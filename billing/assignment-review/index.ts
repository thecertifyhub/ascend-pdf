// assignment-review (Jan 1, 2027): Christian's one-click decision on a HELD Week 2-3 assignment reply.
// Called by tools.ascendleadershipgroup.ca/assignment-review.html (the email buttons open that page; the page asks him to
// confirm, so email link scanners cannot trigger anything). Auth = the row's random review_token.
// POST { action: "info"|"decide", id, t, c }  c: good|needs_work (single parts), gg|gn|ng|nn (Assignment #3: calc+interp), self
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const LABEL: Record<string, string> = { good: "Correct (green reply)", needs_work: "Incorrect (red reply)", self: "I will reply myself",
  gg: "Calculation correct, interpretation correct", gn: "Calculation correct, interpretation incorrect",
  ng: "Calculation incorrect, interpretation correct", nn: "Calculation incorrect, interpretation incorrect" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const id = Number(b.id);
    if (!id || !b.t) return json({ ok: false, msg: "Link is incomplete." }, 400);
    const { data: row } = await sb.from("assignment_feedback_outbox").select("*").eq("id", id).single();
    if (!row || !row.review_token || row.review_token !== String(b.t)) return json({ ok: false, msg: "This link is not valid." }, 403);
    const { data: t } = await sb.from("assignment_graded_templates").select("*").eq("part", row.part ?? "").maybeSingle();
    const choices = row.part === "water_pump" ? ["gg", "gn", "ng", "nn", "self"] : t ? ["good", "needs_work", "self"] : ["self"];
    if (b.action === "info") {
      return json({ ok: true, first_name: row.first_name, email: row.to_email, assignment: t?.label ?? row.lesson_id, status: row.status,
        reason: row.hold_reason, grader: { verdict: row.verdict?.verdict, calculation: row.verdict?.calculation, interpretation: row.verdict?.interpretation,
        confidence: row.verdict?.confidence, issues: row.verdict?.issues ?? [] }, choices: choices.map((c) => ({ c, label: LABEL[c] })) });
    }
    if (b.action !== "decide") return json({ ok: false, msg: "Unknown action." }, 400);
    const c = String(b.c ?? "");
    if (!choices.includes(c)) return json({ ok: false, msg: "That choice does not apply to this assignment." }, 400);
    if (row.status !== "held") return json({ ok: false, msg: `Already handled (${row.status}). Nothing changed.` });
    const runLesson = String(row.lesson_id).split("#")[0];
    if (c === "self") {
      await sb.from("assignment_feedback_outbox").update({ status: "dismissed", hold_reason: (row.hold_reason ?? "") + " | Christian replies himself" })
        .eq("id", id).eq("status", "held");
    } else {
      const calc = c === "gg" || c === "gn" ? "good" : "needs_work";
      const interp = c === "gg" || c === "ng" ? "good" : "needs_work";
      let html = String(t.html).replaceAll("{{first_name}}", row.first_name);
      if (row.part === "water_pump") html = html.replace("{{calc_block}}", t.blocks[calc === "good" ? "calc_good" : "calc_needs_work"])
        .replace("{{interp_block}}", t.blocks[interp === "good" ? "interp_good" : "interp_needs_work"]);
      else html = html.replace("{{block}}", t.blocks[c]);
      const verdict = { ...(row.verdict ?? {}), human: c, ...(row.part === "water_pump" ? { calculation: calc, interpretation: interp, verdict: calc === "good" && interp === "good" ? "good" : "needs_work" } : { verdict: c }) };
      const { data: upd } = await sb.from("assignment_feedback_outbox").update({ html, verdict, status: "pending", scheduled_for: new Date().toISOString(),
        hold_reason: (row.hold_reason ?? "") + " | released by Christian: " + LABEL[c] }).eq("id", id).eq("status", "held").select("id");
      if (!upd?.length) return json({ ok: false, msg: "Already handled. Nothing changed." });
    }
    const { data: still } = await sb.from("assignment_feedback_outbox").select("id").eq("client_id", row.client_id).like("lesson_id", runLesson + "#%").eq("status", "held").neq("part", "review");
    if (!still?.length) await sb.from("assignment_grading_runs").update({ status: "queued" }).eq("client_id", row.client_id).eq("lesson_id", runLesson);
    return json({ ok: true, msg: c === "self" ? `OK. Nothing will be sent to ${row.first_name}; reply yourself.` :
      `Done. ${row.first_name}'s reply (${LABEL[c]}) is queued with the solution files and goes out within a few minutes.` });
  } catch (e) {
    return json({ ok: false, msg: "Error: " + String((e as Error)?.message ?? e) }, 500);
  }
});
