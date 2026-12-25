// system-check (Dec 16, 2026; email rows trimmed Dec 25): the "System checks" section of the daily 9 AM BILLING CHECK email (Make scenario
// "Daily: Billing Check (Stripe vs Contract)"). Read only: it reports, it never changes anything.
//   1. scheduled jobs that failed in the last 24 hours            (database: system_check_db)
//   2. client emails that contradict the records, last 24 hours   (database + Stripe for save-card emails)
//   3. live tool files that differ from the latest version in the repo
//   4. watch list: builds past their expected first real run, not confirmed (database: build_watch)
//   5. books: issues from the morning payout-recorder run (payout_recorder_runs)
// Call: POST with header x-engine-secret (pr_settings.engine_secret). Returns { count, rows, html } and saves it in system_check_runs.
// Runs at 8:50 AM Toronto (cron system-check -> system_check_kick()).
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const REPO = "https://raw.githubusercontent.com/thecertifyhub/ascend-pdf/main/";

type Row = { section: string; item: string; problem: string };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const toronto = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

async function stripe(path: string) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const r = await fetch("https://api.stripe.com/v1/" + path, { headers: { Authorization: "Bearer " + key, "Stripe-Version": "2024-06-20" } });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message ?? ("Stripe " + r.status));
  return j;
}

async function sha(text: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

// 2a. save-card emails sent while Stripe already had a saved card for that client
async function saveCardCheck(): Promise<Row[]> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data } = await sb.from("cadence_outbox").select("to_email, type, scheduled_for")
    .in("type", ["save_card_request", "save_card_reminder"]).eq("status", "sent").gt("scheduled_for", since);
  const out: Row[] = [];
  for (const o of data ?? []) {
    const email = String(o.to_email ?? "").trim().toLowerCase();
    const sentAt = new Date(o.scheduled_for).getTime();
    const cus = await stripe("customers/search?query=" + encodeURIComponent("email:'" + email.replace(/'/g, "\\'") + "'") + "&limit=10");
    let found: any = null;
    for (const c of cus.data ?? []) {
      const pms = await stripe("payment_methods?type=card&limit=10&customer=" + c.id);
      const pm = (pms.data ?? []).find((p: any) => p.created * 1000 < sentAt);
      if (pm) { found = pm; break; }
    }
    if (found) out.push({ section: "Email vs records", item: email,
      problem: `${o.type} sent ${toronto(new Date(sentAt))} Toronto, but a card was already saved in Stripe (${found.card?.brand ?? "card"} ending ${found.card?.last4 ?? "?"}, saved ${toronto(new Date(found.created * 1000))})` });
  }
  return out;
}

// 3. live tool files vs the latest version in the repo
async function liveFilesCheck(): Promise<Row[]> {
  const { data: links } = await sb.from("tool_links").select("id, url").in("id", [2, 13, 23]);
  const url = (id: number) => String((links ?? []).find((l: any) => l.id === id)?.url ?? "").split("?")[0];
  const keyLines = (s: string) => s.replace(/var GENERATOR_KEY = '[^']*';/, "var GENERATOR_KEY = '__GENERATOR_KEY__';").replace(/var ANON = '[^']*';/, "var ANON = '__ANON__';");
  const files = [
    { label: "DM response tool", live: url(2), repo: "web_tools/DM-Response-Tool-v5.4.html", norm: (s: string) => s },
    { label: "Roadmap request form", live: "https://ascendleadershipgroup.ca/roadmap-intake/index.html", repo: "page/request/index.html", norm: (s: string) => s },
    { label: "Pricing", live: url(23), repo: "web_tools/ascend_pricing_v1.html", norm: (s: string) => s },
    { label: "Agreement generator", live: url(13), repo: "web_tools/agreement_generator_v8.template.html", norm: keyLines },
  ];
  const out: Row[] = [];
  for (const f of files) {
    if (!f.live) { out.push({ section: "Live tool", item: f.label, problem: "No live link found in the tools page" }); continue; }
    try {
      const [lr, rr] = await Promise.all([fetch(f.live + "?nocache=" + Date.now(), { cache: "no-store" }), fetch(REPO + f.repo + "?n=" + Date.now())]);
      if (!lr.ok) { out.push({ section: "Live tool", item: f.label, problem: `Live page answered ${lr.status}: ${f.live}` }); continue; }
      if (!rr.ok) { out.push({ section: "Live tool", item: f.label, problem: `Repo file answered ${rr.status}: ${f.repo}` }); continue; }
      const live = f.norm(await lr.text()), repo = await rr.text();
      if ((await sha(live)) !== (await sha(repo)))
        out.push({ section: "Live tool", item: f.label, problem: `The live file differs from the latest version in the repo (live ${live.length} characters, repo ${repo.length}). ${f.live}` });
    } catch (e) {
      out.push({ section: "Live tool", item: f.label, problem: "Could not compare: " + String((e as Error)?.message ?? e) });
    }
  }
  return out;
}

// 5. Books (Dec 24, 2026): issues found by the payout-recorder run of the morning (payouts held or unmatched,
//    Stripe charges with no Zoho payment, wrong customer or currency, clearing balance vs Stripe).
async function booksCheck(): Promise<Row[]> {
  const { data } = await sb.from("payout_recorder_runs").select("ran_at, rows").eq("dry_run", false).order("ran_at", { ascending: false }).limit(1);
  const last = data?.[0];
  if (!last) return [{ section: "Books", item: "Payout recorder", problem: "No run found yet." }];
  if (Date.now() - Date.parse(last.ran_at) > 26 * 3600e3) return [{ section: "Books", item: "Payout recorder", problem: "Last run " + toronto(new Date(last.ran_at)) + ": no run in the last 26 hours." }];
  return (last.rows ?? []) as Row[];
}

function render(rows: Row[]) {
  if (!rows.length) return "";
  const tr = rows.map((r) => `<tr><td style="padding:8px 6px;border-bottom:1px solid #e5e5e5;vertical-align:top">${esc(r.section)}</td>` +
    `<td style="padding:8px 6px;border-bottom:1px solid #e5e5e5;vertical-align:top">${esc(r.item)}</td>` +
    `<td style="padding:8px 6px;border-bottom:1px solid #e5e5e5;vertical-align:top">${esc(r.problem)}</td></tr>`).join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;margin-top:28px">` +
    `<p style="margin:0 0 10px"><b>System checks: ${rows.length} issue(s).</b> Nothing has been changed automatically.</p>` +
    `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:13px">` +
    `<tr><th align="left" style="padding:8px 6px;border-bottom:2px solid #245741">Check</th><th align="left" style="padding:8px 6px;border-bottom:2px solid #245741">Item</th><th align="left" style="padding:8px 6px;border-bottom:2px solid #245741">Problem</th></tr>` +
    tr + `</table></div>`;
}

Deno.serve(async (req) => {
  const secret = req.headers.get("x-engine-secret");
  const ok = !!secret && secret === (await sb.from("pr_settings").select("engine_secret").eq("id", 1).single()).data?.engine_secret;
  if (!ok) return json({ error: "unauthorized" }, 401);
  const rows: Row[] = [];
  const run = async (name: string, f: () => Promise<Row[]>) => {
    try { rows.push(...await f()); } catch (e) { rows.push({ section: "System check", item: name, problem: "This check could not run: " + String((e as Error)?.message ?? e) }); }
  };
  await run("Database checks", async () => {
    const { data, error } = await sb.rpc("system_check_db");
    if (error) throw new Error(error.message);
    return (data ?? []) as Row[];
  });
  await run("Save-card emails vs Stripe", saveCardCheck);
  await run("Live tool files", liveFilesCheck);
  await run("Books (payout recorder)", booksCheck);
  const order = ["Failed job", "Email vs records", "Books", "Live tool", "Watch list", "System check"];
  rows.sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section));
  // Dec 25, 2026 (Christian: the email had become too big to read every day): the email carries only what needs him,
  // money problems and broken jobs. The watch list, live file drift and bank lines to categorize are Claude's work:
  // they stay in rows (full list) for Claude's Monday session, not in the email count or html.
  const forClaude = (r: Row) => r.section === "Watch list" || r.section === "Live tool" ||
    (r.section === "Books" && r.problem.startsWith("Not categorized after"));
  const emailRows = rows.filter((r) => !forClaude(r));
  const html = render(emailRows);
  // saved for the 9 AM BILLING CHECK email (Make reads the latest run: count and html = email rows only)
  await sb.from("system_check_runs").insert({ count: emailRows.length, html, rows });
  return json({ count: emailRows.length, claude_count: rows.length - emailRows.length, rows, html });
});
