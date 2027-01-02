// assignment-grade-run (Jan 1, 2027): LIVE grader for CMRP Week 2-3 assignment feedback.
// Cron (every 5 min) -> picks 1 new completion of a graded lesson (assignment_graded_candidates), claims it in
// assignment_grading_runs (unique client+lesson = never graded twice), reads the Thinkific submission, asks Claude for a
// verdict against assignment_grading_keys, builds the email from assignment_graded_templates and queues it in
// assignment_feedback_outbox. The Week 1 Make sender sends every 'pending' row. Unsure verdicts are queued as 'held'
// (never sent) for Christian. Header x-engine-secret. Body {} (cron) or { dry: true, client_id, lesson_id } (writes nothing).
import { createClient } from "jsr:@supabase/supabase-js@2";
import JSZip from "npm:jszip@3.10.1";
import * as XLSX from "npm:xlsx@0.18.5";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const TK = Deno.env.get("THINKIFIC_API_TOKEN") ?? "";
const AK = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const MODEL = "claude-opus-5-5";

const SYSTEM = `You grade a student's CMRP coaching assignment on behalf of the coach, Christian Dimene. The file belongs to one of his students, so a student name in the file is expected and never a reason to doubt the file or lower confidence. Judge ONLY against the answer key.
ROUNDING RULE (every assignment, overrides any tolerance): never mark "needs_work" because of rounding. If a value differs from the key only because the student rounded or truncated an intermediate value (e.g. failure rate 0.000972 written 0.0010, 0.7711 written 0.77), used fewer decimals, wrote a decimal instead of a percent, or used a slightly different elapsed time, it is correct; at most add a minor note. To decide, recompute from the student's own inputs: if the method and formula are right and the gap comes from rounding, the answer is good. "needs_work" is only for a wrong method, formula, structure or classification, a missing answer, or a value off for a reason other than rounding. When in doubt between a rounding gap and a method error, say so in issues and set confidence "medium". Never invent student values: quote what the file shows. If the file is unreadable, empty, the wrong assignment, or ambiguous, say so and set confidence "low". Reply with ONE JSON object and nothing else.`;
const FORMAT = `Return JSON: {"legible": true|false, "parts": [{"part": "...", "present": true|false, "verdict": "good"|"needs_work", "calculation": "good"|"needs_work"|null, "interpretation": "good"|"needs_work"|"missing"|null, "student_answers": {short key: value as written}, "issues": ["short specific issue"], "confidence": "high"|"medium"|"low"}], "summary": "one or two sentences"}
For single-dimension parts set calculation and interpretation to null. For "water_pump", verdict = "good" only if both dimensions are good.`;

async function gql(query: string, variables: Record<string, unknown>) {
  const r = await fetch("https://api.thinkific.com/stable/graphql", { method: "POST",
    headers: { Authorization: `Bearer ${TK}`, "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }) });
  return await r.json();
}
function b64(buf: Uint8Array) { let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return btoa(s); }
async function claude(content: unknown, system?: string) {
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST",
    headers: { "x-api-key": AK, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 4000, ...(system ? { system } : {}), messages: [{ role: "user", content }] }) });
  const j = await r.json();
  if (j?.error) throw new Error("claude: " + JSON.stringify(j.error).slice(0, 300));
  return (j?.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
}
const parse = (t: string) => { const c = t.replace(/```(json)?/g, ""); return JSON.parse(c.slice(c.indexOf("{"), c.lastIndexOf("}") + 1)); };

async function grade(email: string, lesson: string, keyText: string) {
  const q = `query G($e: EmailAddress!) { userByEmail(email: $e) { assignmentSubmissions(first: 30) { nodes { id status createdAt assignment { lesson { id } } file { name url } } } } }`;
  const u = await gql(q, { e: email });
  const nodes = (u?.data?.userByEmail?.assignmentSubmissions?.nodes ?? []).filter((n: any) => n.assignment?.lesson?.id === lesson)
    .sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const sub = nodes[0];
  if (!sub) throw new Error("no Thinkific submission found for this lesson" + (u?.errors ? " " + JSON.stringify(u.errors).slice(0, 200) : ""));
  if (!sub.file?.url) throw new Error("submission has no file");
  const buf = new Uint8Array(await (await fetch(sub.file.url)).arrayBuffer());
  const name = String(sub.file.name).toLowerCase();
  let block: any;
  if (name.endsWith(".pdf")) block = { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64(buf) } };
  else if (/\.(png|jpe?g|gif|webp)$/.test(name)) {
    const mt = name.endsWith(".png") ? "image/png" : name.endsWith(".gif") ? "image/gif" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
    block = { type: "image", source: { type: "base64", media_type: mt, data: b64(buf) } };
  } else if (name.endsWith(".docx")) {
    const zip = await JSZip.loadAsync(buf); const xml = await zip.file("word/document.xml")!.async("string");
    block = { type: "text", text: "STUDENT FILE (docx text):\n" + xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, "\t").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">") };
  } else if (/\.(xlsx|xls|csv)$/.test(name)) {
    const wb = XLSX.read(buf, { type: "array" });
    block = { type: "text", text: "STUDENT FILE (spreadsheet values):\n" + wb.SheetNames.map((s) => `--- sheet ${s} ---\n` + XLSX.utils.sheet_to_csv(wb.Sheets[s], { blankrows: false })).join("\n") };
  } else return { sub, verdict: null, hold: "file type not supported: " + sub.file.name };
  const txt = await claude([block, { type: "text", text: keyText + "\n\n" + FORMAT }], SYSTEM);
  let verdict: any;
  try { verdict = parse(txt); } catch {
    const t2 = await claude("Rewrite this as one valid JSON object with exactly the same content and structure (each part object holds its own confidence). Output JSON only.\n\n" + txt);
    try { verdict = parse(t2); verdict.repaired = true; } catch { return { sub, verdict: { raw: txt.slice(0, 2000) }, hold: "grader answer could not be read" }; }
  }
  return { sub, verdict, hold: null as string | null };
}

Deno.serve(async (req) => {
  const secret = req.headers.get("x-engine-secret");
  const { data: ps } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
  if (!secret || secret !== ps?.engine_secret) return json({ error: "unauthorized" }, 401);
  const b = await req.json().catch(() => ({}));
  const dry = !!b.dry;
  const { data: st } = await sb.from("assignment_feedback_settings").select("*").eq("id", 1).single();
  let cands: any[] = [];
  if (dry) {
    const { data: p } = await sb.from("p3_clients").select("id,name,email,language").eq("id", b.client_id).single();
    const { data: c } = await sb.from("p3_thinkific_completions").select("completed_at").eq("client_id", b.client_id).eq("thinkific_lesson_id", b.lesson_id).limit(1);
    const { data: bl } = await sb.from("p3b_clients").select("language").ilike("email", String(p?.email ?? "").trim()).order("created_at", { ascending: false }).limit(1);
    const lang = String(bl?.[0]?.language ?? p?.language ?? "EN").toUpperCase() === "FR" ? "FR" : "EN";
    const fn = String(p?.name ?? "").trim().split(" ")[0].toLowerCase().replace(/(^|[-'])([a-zà-ÿ])/g, (_m, a, c2) => a + c2.toUpperCase());
    cands = [{ client_id: b.client_id, lesson_id: b.lesson_id, completed_at: c?.[0]?.completed_at ?? new Date().toISOString(), email: String(p?.email ?? "").toLowerCase().trim(), first_name: fn, language: lang }];
  } else {
    if (!st?.graded_enabled) return json({ skipped: "graded_enabled is off" });
    const { data, error } = await sb.rpc("assignment_graded_candidates", { p_limit: 10 });
    if (error) return json({ error: error.message }, 500);
    cands = data ?? [];
  }
  const out: any[] = [];
  let graded = 0;
  for (const c of cands) {
    if (graded >= 1) break;                                                // grade at most 1 submission per run (time limit)
    // solution files must be in storage BEFORE the submission is claimed; if one is missing, wait (retry next run)
    const { data: tf } = await sb.from("assignment_graded_templates").select("files_en,files_fr").eq("lesson_id", c.lesson_id).eq("active", true);
    const need = [...new Set((tf ?? []).flatMap((t: any) => [...t.files_en, ...(c.language === "FR" ? t.files_fr : [])]))];
    const missing: string[] = [];
    for (const f of need) { const h = await fetch(st.file_base_url + encodeURIComponent(f), { method: "HEAD" }); if (!h.ok) missing.push(f); }
    if (missing.length && !dry) { out.push({ client: c.client_id, lesson: c.lesson_id, waiting: "solution file(s) not in storage yet: " + missing.join(", ") }); continue; }
    if (!dry) {
      const { error: ce } = await sb.from("assignment_grading_runs").insert({ client_id: c.client_id, lesson_id: c.lesson_id, completed_at: c.completed_at });
      if (ce) { out.push({ client: c.client_id, skipped: "already claimed" }); continue; }
    }
    graded++;
    try {
      const { data: tpls } = await sb.from("assignment_graded_templates").select("*").eq("lesson_id", c.lesson_id).eq("active", true);
      const { data: k } = await sb.from("assignment_grading_keys").select("key_text").eq("lesson_id", c.lesson_id).single();
      if (!k) throw new Error("no answer key for lesson " + c.lesson_id);
      const g = await grade(c.email, c.lesson_id, k.key_text);
      const parts: any[] = g.verdict?.parts ?? [];
      const rows: any[] = [];
      for (const t of tpls ?? []) {
        const p = parts.find((x: any) => x.part === t.part);
        if (!g.hold && (!p || p.present === false)) continue;            // part not in the file: no email for it
        let hold = g.hold;
        if (!hold && g.verdict?.legible === false) hold = "file not readable";
        if (!hold && p?.confidence === "low") hold = "grader not sure (low confidence)";
        if (!hold && t.hold_medium_red !== false && p?.confidence === "medium" && p?.verdict === "needs_work") hold = "red verdict with medium confidence";
        const files = [...t.files_en, ...(c.language === "FR" ? t.files_fr : [])];
        if (files.length > 2) hold = hold ?? "more than 2 attachments";
        for (const f of files) if (missing.includes(f)) hold = hold ?? "solution file missing in storage: " + f;
        const v = p?.verdict === "good" ? "good" : "needs_work";
        let html = String(t.html).replaceAll("{{first_name}}", c.first_name);
        if (t.part === "water_pump") {
          html = html.replace("{{calc_block}}", t.blocks[p?.calculation === "good" ? "calc_good" : "calc_needs_work"])
                     .replace("{{interp_block}}", t.blocks[p?.interpretation === "good" ? "interp_good" : "interp_needs_work"]);
        } else html = html.replace("{{block}}", t.blocks[v]);
        const when = new Date(Math.max(new Date(c.completed_at).getTime() + (st.delay_minutes ?? 20) * 60000, Date.now())).toISOString();
        rows.push({ client_id: c.client_id, lesson_id: c.lesson_id + "#" + t.part, to_email: c.email, first_name: c.first_name, language: c.language,
          subject: t.subject, html, file1_name: files[0] ?? null, file1_url: files[0] ? st.file_base_url + encodeURIComponent(files[0]) : null,
          file2_name: files[1] ?? null, file2_url: files[1] ? st.file_base_url + encodeURIComponent(files[1]) : null,
          completed_at: c.completed_at, scheduled_for: when, status: hold ? "held" : "pending", submission_id: g.sub?.id ?? null,
          part: t.part, verdict: p ?? g.verdict, hold_reason: hold });
        if (g.hold) break;                                                   // one held row is enough when the whole file failed
      }
      if (!rows.length) rows.push({ client_id: c.client_id, lesson_id: c.lesson_id + "#none", to_email: c.email, first_name: c.first_name, language: c.language,
        subject: "(no part found)", html: "", completed_at: c.completed_at, scheduled_for: new Date().toISOString(), status: "held",
        submission_id: g.sub?.id ?? null, part: null, verdict: g.verdict, hold_reason: "no assignment part recognised in the file" });
      if (!dry) {
        for (const r of rows) if (r.status === "held") r.review_token = crypto.randomUUID().replace(/-/g, "");
        const { data: ins, error: oe } = await sb.from("assignment_feedback_outbox").insert(rows).select("id,part,status,review_token,hold_reason,verdict");
        if (oe) throw new Error("outbox: " + oe.message);
        // Christian (Jan 1): when the system is really not sure, email him right away with the submitted file and one-click choices
        for (const h of (ins ?? []).filter((x: any) => x.status === "held")) {
          const t = (tpls ?? []).find((x: any) => x.part === h.part);
          const link = (ch: string) => `https://tools.ascendleadershipgroup.ca/assignment-review.html?id=${h.id}&t=${h.review_token}&c=${ch}`;
          const btn = (ch: string, label: string, color: string) => `<a href="${link(ch)}" style="display:inline-block;margin:4px 6px 4px 0;padding:10px 14px;border-radius:6px;background:${color};color:#fff;text-decoration:none;font-weight:bold">${label}</a>`;
          let buttons = "";
          if (h.part === "water_pump") buttons =
            btn("gg", "Calculation correct, interpretation correct", "#245741") + btn("gn", "Calculation correct, interpretation incorrect", "#5b7f3a") +
            btn("ng", "Calculation incorrect, interpretation correct", "#a0522d") + btn("nn", "Calculation incorrect, interpretation incorrect", "#c94a3f");
          else if (t) buttons = btn("good", "Correct (green reply)", "#245741") + btn("needs_work", "Incorrect (red reply)", "#c94a3f");
          buttons += btn("self", "I will reply myself", "#666666");
          const v: any = h.verdict ?? {};
          const sug = h.part === "water_pump" ? `calculation ${v.calculation ?? "?"}, interpretation ${v.interpretation ?? "?"}` : (v.verdict ?? "?");
          const issues = (v.issues ?? []).map((i: string) => `<li>${String(i).replace(/</g, "&lt;")}</li>`).join("");
          const html = `<div style="font-family:Calibri, Arial, Helvetica, sans-serif; font-size:15px; line-height:1.5; color:#111;">` +
            `<p><strong>Review needed: ${c.first_name} (${c.email}), ${t?.label ?? c.lesson_id}</strong></p>` +
            `<p>The grader was not sure, so <strong>nothing was sent to the student</strong>. The submitted file is attached.</p>` +
            `<p>Reason: ${String(h.hold_reason ?? "").replace(/</g, "&lt;")}<br>Grader's suggestion: ${sug} (confidence ${v.confidence ?? "?"})</p>` +
            (g.verdict?.summary ? `<p>${String(g.verdict.summary).replace(/</g, "&lt;")}</p>` : "") + (issues ? `<ul>${issues}</ul>` : "") +
            `<p>Choose the verdict. The system builds the reply from your template, attaches the solution files and sends it within a few minutes.</p><p>${buttons}</p></div>`;
          const sf = g.sub?.file?.url ? { n: g.sub.file.name, u: g.sub.file.url } : (t?.files_en?.[0] ? { n: t.files_en[0], u: st.file_base_url + encodeURIComponent(t.files_en[0]) } : null);
          await sb.from("assignment_feedback_outbox").insert({ client_id: c.client_id, lesson_id: `${c.lesson_id}#${h.part ?? "none"}#review`,
            to_email: "info@thecertifyhub.com", first_name: "Christian", language: "EN", subject: `Review needed: ${c.first_name} - ${t?.label ?? "assignment"}`,
            html, file1_name: sf?.n ?? null, file1_url: sf?.u ?? null, completed_at: c.completed_at, scheduled_for: new Date().toISOString(),
            status: sf ? "pending" : "held", part: "review", hold_reason: sf ? null : "no file to attach" });
        }
        const anyHeld = rows.some((r) => r.status === "held");
        await sb.from("assignment_grading_runs").update({ status: anyHeld ? "held" : "queued", submission_id: g.sub?.id ?? null, verdict: g.verdict })
          .eq("client_id", c.client_id).eq("lesson_id", c.lesson_id);
      }
      out.push({ client: c.client_id, lesson: c.lesson_id, submission: g.sub?.id, rows: rows.map((r) => ({ part: r.part, status: r.status, hold_reason: r.hold_reason,
        verdict: r.verdict?.verdict, calc: r.verdict?.calculation, interp: r.verdict?.interpretation, conf: r.verdict?.confidence, files: [r.file1_name, r.file2_name], ...(dry ? { html: r.html } : {}) })) });
    } catch (e) {
      const msg = String((e as Error)?.message ?? e).slice(0, 500);
      if (!dry) await sb.from("assignment_grading_runs").update({ status: "error", error: msg }).eq("client_id", c.client_id).eq("lesson_id", c.lesson_id);
      out.push({ client: c.client_id, lesson: c.lesson_id, error: msg });
    }
  }
  return json({ dry, processed: out });
});
