// roadmap-page: public API behind the lead's personal roadmap page (ascendleadershipgroup.ca/roadmap/?id=<token>).
// GET  ?t=<token>                       -> what the page shows (first name, language, role, video, thumbnail and PDF links, booking link)
// POST {"t": "<token>", "event": "..."} -> records a viewing event in roadmap_views
// The token (36 random characters, roadmap_requests.token) is the only key: no list, no search, nothing else exposed.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const EVENTS = new Set(["open", "play", "25", "50", "75", "90", "100", "pdf", "book_click", "thumb_click"]);   // thumb_click: clicked the locked video on the gate
const LINK_S = 60 * 60 * 6;   // video and PDF links last 6 hours; the page asks again on every visit
// Booking gate (Dec 2, 2026): roadmaps delivered from this moment open only once the 15-minute review is booked.
// Roadmaps delivered before stay open. Call roadmaps (live_call, or source = call) are not gated.
const GATE_FROM = Date.parse("2026-12-02T16:05:00Z");

// the lead's booked call (not cancelled): the next upcoming one, else the latest.
// Dec 15, 2026: any booked call unlocks the roadmap, whatever the call: the 15-minute review (debrief_bookings)
// or any other call booked in Zoho Bookings (booking_reminders, e.g. the 20-minute roadmap call).
async function review(email: string) {
  const em = String(email ?? "").trim().toLowerCase();
  const [{ data: d1 }, { data: d2 }] = await Promise.all([
    sb.from("debrief_bookings").select("start_at,status").eq("email", em).neq("status", "cancelled").order("start_at", { ascending: false }).limit(5),
    sb.from("booking_reminders").select("meeting_start_time,is_cancelled").ilike("customer_email", em.replace(/[\\%_]/g, "\\$&"))
      .or("is_cancelled.is.null,is_cancelled.eq.false").not("meeting_start_time", "is", null).order("meeting_start_time", { ascending: false }).limit(5),
  ]);
  const data = [...(d1 ?? []).map((b: any) => ({ start_at: b.start_at })), ...(d2 ?? []).map((b: any) => ({ start_at: b.meeting_start_time }))];
  if (!data.length) return null;
  const now = Date.now();
  const up = data.filter((b: any) => Date.parse(b.start_at) >= now - 30 * 60 * 1000).sort((a: any, b: any) => Date.parse(a.start_at) - Date.parse(b.start_at));
  return up[0] ?? data.sort((a: any, b: any) => Date.parse(b.start_at) - Date.parse(a.start_at))[0];
}

// phone for the calendar form: +country code needed (Zoho picks the flag from it). Unclear local numbers are left out.
function phoneE164(p: unknown) {
  const raw = String(p ?? "").trim(), d = raw.replace(/\D/g, "");
  if (/^\+/.test(raw) && d.length >= 8) return "+" + d;
  if (/^00/.test(raw) && d.length >= 10) return "+" + d.slice(2);
  if (d.length === 10) return "+1" + d;
  if (d.length === 11 && d[0] === "1") return "+" + d;
  return "";
}
const starsOf = (o: any) => { const m = String(o?.conclusion ?? "").match(/\((\d) of 5\)/); return m ? Number(m[1]) : 0; };

async function byToken(t: string) {
  if (!/^[A-Za-z0-9-]{20,64}$/.test(t ?? "")) return null;
  const { data } = await sb.from("roadmap_requests")
    .select("id,first_name,last_name,email,phone,language,status,video_path,target_role,sent_at,live_call,source").eq("token", t).maybeSingle();
  if (!data || !["video_ready", "sent"].includes(data.status) || !data.video_path) return null;
  return data;
}

/** Live-call view (Dec 1, 2026): the roadmap content in 4 sections, presented by Christian on a 20-minute call.
 *  Shows the latest draft (regenerating during the call updates the page). Records no viewing event. */
async function live(t: string) {
  if (!/^[A-Za-z0-9-]{20,64}$/.test(t ?? "")) return json({ error: "not_found" }, 404);
  const { data: q } = await sb.from("roadmap_requests")
    .select("id,email,first_name,last_name,language,region,status,target_role,target_title,target_location").eq("token", t).maybeSingle();
  if (!q || ["received", "generating", "not_fit", "error"].includes(q.status)) return json({ error: "not_found" }, 404);
  const [{ data: d }, { data: f }, { data: pr }, { data: bk }] = await Promise.all([
    sb.from("roadmap_drafts").select("json_generated,json_approved").eq("request_id", q.id).maybeSingle(),
    sb.from("roadmap_files").select("path").eq("request_id", q.id).eq("kind", "pdf").maybeSingle(),
    sb.from("roadmap_prices").select("*").eq("region", q.region || "CA").maybeSingle(),
    // call date for the deposit deadline: the lead's booked call (not cancelled)
    sb.from("booking_reminders").select("meeting_start_time,meeting_start_time_local_iso")
      .ilike("customer_email", String(q.email ?? "").trim().replace(/[\\%_]/g, "\\$&")).or("is_cancelled.is.null,is_cancelled.eq.false")
      .order("meeting_start_time", { ascending: false }).limit(10),
  ]);
  const since = Date.now() - 36 * 3600 * 1000;
  const bks = (bk ?? []).filter((b: any) => b.meeting_start_time);
  const up = bks.filter((b: any) => Date.parse(b.meeting_start_time) >= since);
  const call = up.length ? up[up.length - 1] : bks[0];   // next upcoming call, else the most recent one
  const call_date = call ? String(call.meeting_start_time_local_iso ?? call.meeting_start_time).slice(0, 10) : null;
  const doc: any = (q.status === "to_review" ? d?.json_generated : (d?.json_approved ?? d?.json_generated)) ?? null;
  if (!doc) return json({ error: "not_found" }, 404);
  const pdf = f?.path ? await sb.storage.from("roadmap-decks").createSignedUrl(f.path, LINK_S, { download: true }) : null;
  const m = doc.market ?? {}, sv = doc.script_vars ?? {};
  return json({
    first_name: String(q.first_name ?? "").trim().split(/\s+/)[0],
    lang: q.language === "FR" ? "FR" : "EN",
    suggested: !q.target_title && (!q.target_role || q.target_role === "other"),
    family: m.stated_family ?? doc.target?.target_family ?? "specialist",
    today: doc.today ?? {}, target: doc.target ?? {},
    have: { experience: sv.experience_have ?? null, expertise: sv.expertise_have ?? null, credentials: sv.credentials ?? null },
    requirements: { experience: doc.requirements?.experience ?? null, expertise: doc.requirements?.expertise ?? null, certification: doc.requirements?.certification ?? null },
    market: { variant: m.variant ?? null, country: m.country ?? null, rows: (m.rows ?? []).map((x: any) => ({
      region: x.region, target: x.target && { median: x.target.median, low: x.target.low, high: x.target.high, currency: x.target.currency, period: x.target.period, source: x.target.source, title: x.target.occupation_title },
      current: x.current && { median: x.current.median, currency: x.current.currency } })) },
    demand: doc.demand ?? {},
    pillars: (doc.pillars ?? []).map((p: any) => ({ name: p.name, score: p.score, status: p.status, note: p.note })),
    gaps: (doc.gaps ?? []).map((g: any) => ({ title: g.title, text: g.text })),
    prices: pr ?? doc.prices ?? null,
    pdf_url: pdf?.data?.signedUrl ?? null,
    call_date,
  });
}

/** Waiting page (Dec 19, 2026, Google US fast path): right after the form, the lead lands on their page while the
 *  roadmap is written and the video is made. Shows the progress and the booking calendar; the page reloads itself
 *  when the video is ready. Only for fast path sources; every other request stays "not found" until it is sent. */
// Waiting-page progress (Dec 19, 2026): an estimate from the real stage and the usual time of each stage, never 100
// before the video is ready. Writing 0-25% (about 75 s), narration 25-40% (about 45 s), filming 40-95% (about 200 s),
// then a slow creep to 99%. Returns [now, 15 seconds from now] so the page can animate between checks.
function progress(status: string, created: string, updated: string): [number, number] {
  const at = (s: number) => {
    const sc = s - Date.parse(created) / 1000, su = s - Date.parse(updated || created) / 1000;
    let p: number;
    if (["received", "generating"].includes(status)) p = 25 * Math.min(1, sc / 75) - 1;
    else if (["to_review", "approved", "voicing", "voiced"].includes(status)) p = 25 + 15 * Math.min(1, su / 45) - 1;
    else if (status === "building") p = su <= 200 ? 40 + 55 * su / 200 : 95 + 4 * (1 - Math.exp(-(su - 200) / 120));
    else p = 5;
    return Math.max(1, Math.min(99, Math.round(p)));
  };
  const now = Date.now() / 1000;
  return [at(now), at(now + 15)];
}

async function preparing(u: URL) {
  const t = u.searchParams.get("t") ?? "";
  if (!/^[A-Za-z0-9-]{20,64}$/.test(t)) return json({ error: "not_found" }, 404);
  const { data: q } = await sb.from("roadmap_requests")
    .select("id,first_name,last_name,email,phone,language,status,source,created_at,video_path,live_call").eq("token", t).maybeSingle();
  if (!q || q.live_call || !["google_us", "google_test"].includes(q.source)) return json({ error: "not_found" }, 404);
  const lang = q.language === "FR" ? "FR" : "EN";
  // steps: 1 roadmap being written, 2 voice being recorded, 3 video being built
  const step = ["received", "generating"].includes(q.status) ? 1 : ["to_review", "approved"].includes(q.status) ? 2 : q.status === "voiced" ? 3 : 3;
  const mins = (Date.now() - Date.parse(q.created_at)) / 60000;
  const stuck = ["error", "not_fit"].includes(q.status) || (q.status === "to_review" && mins > 10);
  const slow = stuck || mins > 15;   // Dec 19, 2026: about 5 minutes in total now (video filmed on Render Workflows)
  const pp = progress(q.status, q.created_at, q.updated_at);
  const rv = await review(q.email);
  if (u.searchParams.get("check")) return json({ preparing: true, step, booked: !!rv, review: rv || null, slow, pct: pp[0], pct_next: pp[1] });
  const { data: s0 } = await sb.from("roadmap_machine_settings").select("booking_url_en,booking_url_fr").eq("id", 1).single();
  const base = (lang === "FR" ? s0?.booking_url_fr : s0?.booking_url_en) ?? null;
  const name = [q.first_name, q.last_name].map((x: any) => String(x ?? "").trim()).filter(Boolean).join(" ");
  const booking_url = base ? base + (base.includes("?") ? "&" : "?") + "Name=" + encodeURIComponent(name) + "&Email=" + encodeURIComponent(String(q.email ?? "").trim()) : null;
  if (u.searchParams.get("me") !== "1") {
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await sb.from("roadmap_views").select("id", { count: "exact", head: true }).eq("request_id", q.id).eq("event", "open").eq("detail", "wait").gte("at", since);
    if (!count) await sb.from("roadmap_views").insert({ request_id: q.id, event: "open", detail: "wait" });   // landed on the waiting page
  }
  return json({
    preparing: true, step, slow, booked: !!rv, pct: pp[0], pct_next: pp[1],
    review: rv ? { start_at: rv.start_at, upcoming: Date.parse(rv.start_at) > Date.now() } : null,
    first_name: String(q.first_name ?? "").trim().split(/\s+/)[0], lang, booking_url,
    prefill: { first: String(q.first_name ?? "").trim(), last: String(q.last_name ?? "").trim(), email: String(q.email ?? "").trim(), phone: phoneE164(q.phone) },
  });
}

Deno.serve(async (r) => {
  if (r.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(r.url);

  if (r.method === "GET" && u.searchParams.get("view") === "live") return live(u.searchParams.get("t") ?? "");

  if (r.method === "GET") {
    const q = await byToken(u.searchParams.get("t") ?? "");
    if (!q) return await preparing(u);
    const lang = q.language === "FR" ? "FR" : "EN";
    // Dec 16, 2026: only the live roadmap call source (src=call) is never gated. followup_channel='call' means Simone phones the lead.
    const gatable = !q.live_call && q.source !== "call" && q.sent_at && Date.parse(q.sent_at) >= GATE_FROM;
    const rv = gatable ? await review(q.email) : null;
    const booked = gatable ? !!rv : true;
    if (u.searchParams.get("check")) return json({ booked });   // the gated page polls this until the booking lands
    const me = u.searchParams.get("me") === "1";   // Christian's own visits (flag set on his browsers) are not recorded
    if (!booked) {
      const [{ data: d0 }, { data: s0 }, { data: th0 }] = await Promise.all([
        sb.from("roadmap_drafts").select("json_approved").eq("request_id", q.id).maybeSingle(),
        sb.from("roadmap_machine_settings").select("booking_url_en,booking_url_fr").eq("id", 1).single(),
        sb.from("roadmap_files").select("path").eq("request_id", q.id).eq("kind", "poster").maybeSingle(),
      ]);
      const poster0 = th0?.path ? await sb.storage.from("roadmap-decks").createSignedUrl(th0.path, LINK_S) : null;   // slide 1, shown locked
      const doc: any = d0?.json_approved ?? {};
      const tg = doc.market?.rows?.[0]?.target ?? null;
      const dm = doc.demand ?? {};
      const demand = dm.us?.openings ? { per_year: Math.round(Number(dm.us.openings)), country: "US", period: dm.us.period ?? null }
        : dm.national?.openings ? { per_year: Math.round(Number(dm.national.openings) / 10 / 10) * 10, country: "CA", period: dm.national.period ?? null }
        : null;   // COPS openings cover 10 years: shown per year
      const base = (lang === "FR" ? s0?.booking_url_fr : s0?.booking_url_en) ?? null;
      const name = [q.first_name, q.last_name].map((x: any) => String(x ?? "").trim()).filter(Boolean).join(" ");
      const booking_url = base ? base + (base.includes("?") ? "&" : "?") + "Name=" + encodeURIComponent(name) + "&Email=" + encodeURIComponent(String(q.email ?? "").trim()) : null;
      if (!me) await sb.from("roadmap_views").insert({ request_id: q.id, event: "open", detail: "gate" });   // landed on the booking calendar (gate)
      return json({
        gated: true,
        poster_url: poster0?.data?.signedUrl ?? null,
        first_name: String(q.first_name ?? "").trim().split(/\s+/)[0], lang,
        role: String(doc.script_vars?.target_role ?? doc.target?.target_role_label ?? q.target_role ?? "").trim(),
        booking_url,
        prefill: { first: String(q.first_name ?? "").trim(), last: String(q.last_name ?? "").trim(), email: String(q.email ?? "").trim(), phone: phoneE164(q.phone) },   // fills the embedded calendar's form
        teaser: {
          pay: tg ? { low: tg.low, high: tg.high, median: tg.median, currency: tg.currency, period: tg.period, source: tg.source } : null,
          demand,
          // market outlook, the same data as the roadmap's demand slide: US projections, else the federal (COPS) outlook, else Job Bank provincial ratings
          outlook: dm.us?.openings ? { kind: "us", per_year: Math.round(Number(dm.us.openings)), growth: dm.us.growth_pct ?? null, growth_all: dm.us.growth_all_pct ?? null, period: dm.us.period ?? null }
            : dm.national?.openings ? { kind: "ca", per_year: Math.round(Number(dm.national.openings) / 10 / 10) * 10, balance: /balance/i.test(String(dm.national.conclusion ?? "")),
                                        conclusion: dm.national.conclusion ?? null, period: dm.national.period ?? null }
            : (dm.provincial ?? []).length ? (() => {
                const p0 = dm.provincial[0], best = [...(dm.elsewhere ?? [])].sort((a: any, b: any) => starsOf(b) - starsOf(a))[0];
                return { kind: "prov", stars: starsOf(p0), geo: p0.geography, period: p0.period ?? null,
                         elsewhere: best && starsOf(best) > starsOf(p0) ? { stars: starsOf(best), geo: best.geography } : null };
              })()
            : null,
          status: { experience: doc.requirements?.experience ?? null, expertise: doc.requirements?.expertise ?? null },
        },
      });
    }
    const [{ data: d }, { data: f }, { data: s }, { data: th }] = await Promise.all([
      sb.from("roadmap_drafts").select("json_approved").eq("request_id", q.id).maybeSingle(),
      sb.from("roadmap_files").select("path").eq("request_id", q.id).eq("kind", "pdf").maybeSingle(),
      sb.from("roadmap_machine_settings").select("booking_url_en,booking_url_fr").eq("id", 1).single(),
      sb.from("roadmap_files").select("path").eq("request_id", q.id).eq("kind", "poster").maybeSingle(),
    ]);
    const doc = d?.json_approved ?? {};
    const role = String(doc.script_vars?.target_role ?? doc.target?.target_role_label ?? q.target_role ?? "").trim();
    const video = await sb.storage.from("roadmap-videos").createSignedUrl(q.video_path, LINK_S);
    const poster = th?.path ? await sb.storage.from("roadmap-decks").createSignedUrl(th.path, LINK_S) : null;   // slide 1
    const pdf = f?.path ? await sb.storage.from("roadmap-decks").createSignedUrl(f.path, LINK_S, { download: true }) : null;
    if (!me) await sb.from("roadmap_views").insert({ request_id: q.id, event: "open" });
    return json({
      first_name: String(q.first_name ?? "").trim().split(/\s+/)[0],
      lang, role,
      video_url: video.data?.signedUrl ?? null,
      pdf_url: pdf?.data?.signedUrl ?? null,
      poster_url: poster?.data?.signedUrl ?? null,
      booking_url: (lang === "FR" ? s?.booking_url_fr : s?.booking_url_en) ?? null,
      review: rv ? { start_at: rv.start_at, upcoming: Date.parse(rv.start_at) > Date.now() } : null,   // gated leads: the page shows their booked review instead of a booking button
    });
  }

  if (r.method === "POST") {
    const b = await r.json().catch(() => ({}));
    let q: any = await byToken(b.t);
    if (!q && /^[A-Za-z0-9-]{20,64}$/.test(b.t ?? "")) {   // waiting page (fast path): booking clicks before the video is ready
      const { data: w } = await sb.from("roadmap_requests").select("id,source").eq("token", b.t).maybeSingle();
      if (w && ["google_us", "google_test"].includes(w.source)) q = w;
    }
    if (!q) return json({ error: "not_found" }, 404);
    const ev = String(b.event ?? "");
    if (!EVENTS.has(ev)) return json({ error: "bad_event" }, 400);
    if (b.me) return json({ ok: true, me: true });
    // one row per event per 10 minutes (a replay or a refresh does not inflate the counts); every booking click counts
    if (ev !== "book_click") {
      const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { count } = await sb.from("roadmap_views").select("id", { count: "exact", head: true })
        .eq("request_id", q.id).eq("event", ev).gte("at", since);
      if ((count ?? 0) > 0) return json({ ok: true, dup: true });
    }
    await sb.from("roadmap_views").insert({ request_id: q.id, event: ev });
    return json({ ok: true });
  }
  return json({ error: "method" }, 405);
});
