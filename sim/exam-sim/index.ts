// exam-sim: Ascend exam simulator (replaces ClassMarker). Dec 26, 2026.
// Tables: sim_tests, sim_questions, sim_attempts, sim_answers, sim_pilot, sim_settings (RLS on, service role only).
// Callers:
//   - Client page /exam and admin page /exam-admin (Render): POST with "Authorization: Bearer <Supabase Auth access token>"
//     (the same login as the client portal). Admin = email in delivery_admins.
//   - import_bank: POST header x-engine-secret (pr_settings.engine_secret); loads sim/bank_<v>.enc from GitHub.
// Correct answers are never sent before an attempt is submitted. Timer and grading are server-side.
// Nothing here writes p3_* or p4_* tables (Portal project). p3_classmarker_attempts is read only (attempt numbering).
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-engine-secret, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GRACE_MS = 60_000; // answers saved up to 60 s after the deadline still count (network delay)
const PRODUCT: Record<string, string> = { CMRP: "CMRP", CAMA: "CAMA", PMP: "PMP" };

function j(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });
}
class Http extends Error { constructor(public status: number, msg: string) { super(msg); } }

type Test = { code: string; title: string; program: string; kind: string; time_limit_min: number; pass_pct: number;
  shuffle_options: boolean; classmarker_test_id: string | null; sort_order: number; active: boolean;
  unlock_rule: { min_week?: number; passed?: string[] } | null };
type Q = { test_code: string; position: number; cm_question_id: string | null; pillar: string | null; question: string;
  options: string[]; correct_idx: number; feedback: string | null; points: number };

async function caller(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) throw new Http(401, "login required");
  const { data, error } = await sb.auth.getUser(token);
  const email = data?.user?.email?.toLowerCase().trim();
  if (error || !email) throw new Http(401, "login required");
  const { data: adm } = await sb.from("delivery_admins").select("email").eq("email", email).maybeSingle();
  const md = (data?.user?.user_metadata ?? {}) as Record<string, string>;
  return { email, admin: !!adm, metaName: md.full_name || md.name || md.first_name || null };
}

async function identity(email: string, program: string) {
  const { data } = await sb.rpc("p4_vq_identity", { p_email: email, p_product: PRODUCT[program] ?? program });
  const r = Array.isArray(data) ? data[0] : data;
  return { p3_id: r?.p3_id ?? null as string | null, name: r?.p3_name ?? null as string | null, eng_id: r?.eng_id ?? null };
}

async function allowedPrograms(email: string, admin: boolean) {
  if (admin) return { programs: ["CMRP", "CAMA", "PMP"], name: null as string | null, pilot: true, test: false };
  const { data: te } = await sb.from("sim_settings").select("v").eq("k", "test_emails").maybeSingle();
  if ((te?.v ?? "").split(",").map((x: string) => x.trim().toLowerCase()).includes(email))
    return { programs: ["CMRP", "CAMA", "PMP"], name: "Test Client", pilot: true, test: true };
  const { data: p0 } = await sb.from("sim_pilot").select("email").eq("email", email).maybeSingle();
  // Cutover switch: sim_settings open_all = 'true' opens the simulator to every client with an engagement (not only the pilot list).
  const { data: oa } = await sb.from("sim_settings").select("v").eq("k", "open_all").maybeSingle();
  const p = p0 || (oa?.v ?? "").trim().toLowerCase() === "true";
  const progs: string[] = []; let name: string | null = null;
  for (const prog of ["CMRP", "CAMA", "PMP"]) {
    const id = await identity(email, prog);
    if (id.name && !name) name = id.name;
    if (id.eng_id) progs.push(prog);
  }
  return { programs: p ? progs : [], name, pilot: !!p, test: false };
}

async function getTest(code: string): Promise<Test> {
  const { data } = await sb.from("sim_tests").select("*").eq("code", code).maybeSingle();
  if (!data || !data.active) throw new Http(404, "test not found");
  return data as Test;
}
async function getQuestions(code: string): Promise<Q[]> {
  const { data, error } = await sb.from("sim_questions").select("*").eq("test_code", code).order("position");
  if (error) throw error;
  return (data ?? []) as Q[];
}
function shuffled(n: number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const r = new Uint32Array(1); crypto.getRandomValues(r);
    const k = r[0] % (i + 1); [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

// Options that refer to other options keep their meaning (Christian, Dec 26):
// "All/None of the above/these/options" always stay last; a question with an option like "a and b" or "Both (A) and (B)" is not shuffled.
const PIN_LAST = /^\s*(all|none|any)\b[^.]{0,30}\b(above|these|options)\b[^.]{0,20}\.?\s*$/i;
const LETTER_COMBO = /^\s*(both\s+)?\(?[a-d]\)?\s*(,|and|&)\s*\(?[a-d]\)?(\s*(,|and|&)\s*\(?[a-d]\)?)?\s*(only)?\s*\.?\s*$/i;
// A retake never repeats the previous attempt's order for a question, and the correct answer moves to a new letter
// whenever the question has 3 or more options that can move (Christian, Dec 26: orders looked repeated between attempts).
function optionOrder(options: string[], prev?: number[], correct?: number) {
  if (options.some((o) => LETTER_COMBO.test(o))) return options.map((_, i) => i);
  const free = options.map((_, i) => i).filter((i) => !PIN_LAST.test(options[i]));
  const pinned = options.map((_, i) => i).filter((i) => PIN_LAST.test(options[i]));
  let best: number[] = [];
  for (let tries = 0; tries < 30; tries++) {
    const o = [...shuffled(free.length).map((k) => free[k]), ...pinned];
    best = o;
    if (!prev || prev.length !== o.length || free.length < 2) break;
    const same = o.every((v, i) => v === prev[i]);
    const keyStays = correct !== undefined && free.includes(correct) && free.length >= 3 && o.indexOf(correct) === prev.indexOf(correct);
    if (!same && !keyStays) break;
  }
  return best;
}

async function priorAttempts(email: string, clientRef: string | null, t: Test) {
  let n = 0;
  if (clientRef && t.classmarker_test_id) {
    const { count } = await sb.from("p3_classmarker_attempts").select("id", { count: "exact", head: true })
      .eq("client_id", clientRef).eq("exam_id", t.classmarker_test_id);
    n += count ?? 0;
  }
  const { count: c2 } = await sb.from("sim_attempts").select("id", { count: "exact", head: true })
    .eq("email", email).eq("test_code", t.code).eq("status", "submitted");
  return n + (c2 ?? 0);
}

async function loadAttempt(id: string, email: string, admin: boolean) {
  const { data } = await sb.from("sim_attempts").select("*").eq("id", id).maybeSingle();
  if (!data || (data.email !== email && !admin)) throw new Http(404, "attempt not found");
  return data;
}

function expired(a: { deadline_at: string | null }, graceMs = 0) {
  return !!a.deadline_at && Date.now() > new Date(a.deadline_at).getTime() + graceMs;
}

async function grade(a: any, auto: boolean) {
  const t = await getTest(a.test_code);
  const qs = await getQuestions(a.test_code);
  const { data: ans } = await sb.from("sim_answers").select("position, choice_idx").eq("attempt_id", a.id);
  const chosen = new Map((ans ?? []).map((x: any) => [x.position, x.choice_idx]));
  let correct = 0, total = 0;
  const pill: Record<string, { correct: number; total: number }> = {};
  for (const q of qs) {
    total += q.points;
    const ok = chosen.get(q.position) === q.correct_idx;
    if (ok) correct += q.points;
    if (q.pillar) {
      pill[q.pillar] ??= { correct: 0, total: 0 };
      pill[q.pillar].total += q.points; if (ok) pill[q.pillar].correct += q.points;
    }
  }
  const pct = total ? Math.round((correct / total) * 1000) / 10 : 0;
  const pillar_scores = Object.fromEntries(Object.entries(pill).map(([k, v]) =>
    [k, { ...v, pct: v.total ? Math.round((v.correct / v.total) * 1000) / 10 : 0 }]));
  // Only the first submit wins (status still open).
  const { data: upd } = await sb.from("sim_attempts").update({
    status: "submitted", submitted_at: new Date().toISOString(), auto_submitted: auto,
    correct_count: correct, total, score_pct: pct, passed: pct >= Number(t.pass_pct), pillar_scores,
  }).eq("id", a.id).eq("status", "open").select("*").maybeSingle();
  return upd ?? (await sb.from("sim_attempts").select("*").eq("id", a.id).single()).data;
}

// Batches (Christian, Dec 26): CMRP Mocks #1-5 open once the Week 4 gate is passed (program week 5 or more);
// Mocks #6-11 open once each of #1-5 has a best score at or above its pass mark. Rules live in sim_tests.unlock_rule.
async function programWeek(email: string, program: string) {
  const id = await identity(email, program);
  if (!id.eng_id) return { week: 0, p3_id: id.p3_id };
  const { data } = await sb.from("p3b_engagements").select("current_week, delivery_status").eq("id", id.eng_id).maybeSingle();
  const done = data?.delivery_status === "completed";
  return { week: done ? 99 : Number(data?.current_week ?? 0), p3_id: id.p3_id };
}
async function bestScores(email: string, p3Id: string | null, codes: string[]) {
  const best: Record<string, number> = {};
  if (!codes.length) return best;
  const { data: sa } = await sb.from("sim_attempts").select("test_code, score_pct").eq("email", email).eq("status", "submitted").in("test_code", codes);
  for (const a of sa ?? []) best[a.test_code] = Math.max(best[a.test_code] ?? 0, Number(a.score_pct));
  if (p3Id) {
    const { data: ts } = await sb.from("sim_tests").select("code, classmarker_test_id").in("code", codes);
    const byCm = new Map((ts ?? []).filter((t: any) => t.classmarker_test_id).map((t: any) => [t.classmarker_test_id, t.code]));
    if (byCm.size) {
      const { data: cr } = await sb.from("p3_classmarker_results").select("exam_id, best_score").eq("client_id", p3Id).in("exam_id", [...byCm.keys()]);
      for (const r of cr ?? []) { const c = byCm.get(r.exam_id)!; best[c] = Math.max(best[c] ?? 0, Number(r.best_score ?? 0)); }
    }
  }
  return best;
}
async function lockState(email: string, bypass: boolean, tests: Test[]) {
  const out: Record<string, { locked: boolean; reason: string | null }> = {};
  const weeks: Record<string, { week: number; p3_id: string | null }> = {};
  const need = new Set<string>();
  for (const t of tests) for (const c of t.unlock_rule?.passed ?? []) need.add(c);
  let best: Record<string, number> = {}; let passMarks: Record<string, number> = {}; let titles: Record<string, string> = {};
  for (const t of tests) {
    const r = t.unlock_rule;
    if (bypass || !r) { out[t.code] = { locked: false, reason: null }; continue; }
    weeks[t.program] ??= await programWeek(email, t.program);
    const w = weeks[t.program];
    if (r.min_week && w.week < r.min_week) { out[t.code] = { locked: true, reason: `Opens after the Week ${r.min_week - 1} gate.` }; continue; }
    if (r.passed?.length) {
      if (!Object.keys(passMarks).length && need.size) {
        best = await bestScores(email, w.p3_id, [...need]);
        const { data: pm } = await sb.from("sim_tests").select("code, pass_pct, title").in("code", [...need]);
        passMarks = Object.fromEntries((pm ?? []).map((x: any) => [x.code, Number(x.pass_pct)]));
        titles = Object.fromEntries((pm ?? []).map((x: any) => [x.code, x.title]));
      }
      const missing = r.passed.filter((c) => (best[c] ?? -1) < (passMarks[c] ?? 80));
      if (missing.length) {
        out[t.code] = { locked: true, reason: `Opens once you score ${passMarks[r.passed[0]] ?? 80}% or more on each of: ${r.passed.map((c) => titles[c]?.replace(/^.*Mock Exam /, "Mock ") ?? c).join(", ")}. Still to pass: ${missing.map((c) => titles[c]?.replace(/^.*Mock Exam /, "Mock ") ?? c).join(", ")}.` };
        continue;
      }
    }
    out[t.code] = { locked: false, reason: null };
  }
  return out;
}

async function startPayload(a: any, t: Test) {
  const qs = await getQuestions(t.code);
  const { data: ans } = await sb.from("sim_answers").select("position, choice_idx, bookmarked").eq("attempt_id", a.id);
  const orders = a.option_orders as Record<string, number[]>;
  const answers: Record<number, number | null> = {}, bookmarks: number[] = [];
  for (const x of ans ?? []) {
    const ord = orders[String(x.position)];
    if (x.choice_idx !== null && ord) answers[x.position] = ord.indexOf(x.choice_idx);
    if (x.bookmarked) bookmarks.push(x.position);
  }
  return {
    attempt_id: a.id, attempt_number: a.attempt_number, test: { code: t.code, title: t.title, program: t.program,
      kind: t.kind, pass_pct: t.pass_pct, time_limit_min: t.time_limit_min },
    started_at: a.started_at, deadline_at: a.deadline_at, server_now: new Date().toISOString(),
    questions: qs.map((q) => ({ pos: q.position, text: q.question,
      options: (orders[String(q.position)] ?? q.options.map((_, i) => i)).map((i) => q.options[i]) })),
    answers, bookmarks,
  };
}

async function resultPayload(a: any) {
  const t = await getTest(a.test_code);
  const qs = await getQuestions(a.test_code);
  const { data: ans } = await sb.from("sim_answers").select("position, choice_idx, bookmarked").eq("attempt_id", a.id);
  const m = new Map((ans ?? []).map((x: any) => [x.position, x]));
  const orders = a.option_orders as Record<string, number[]>;
  return {
    attempt_id: a.id, email: a.email, attempt_number: a.attempt_number,
    test: { code: t.code, title: t.title, program: t.program, kind: t.kind, pass_pct: t.pass_pct },
    started_at: a.started_at, submitted_at: a.submitted_at, auto_submitted: a.auto_submitted,
    correct_count: a.correct_count, total: a.total, score_pct: a.score_pct, passed: a.passed, pillar_scores: a.pillar_scores,
    review: qs.map((q) => {
      const ord = orders[String(q.position)] ?? q.options.map((_, i) => i);
      const x: any = m.get(q.position);
      const chosen = x?.choice_idx ?? null;
      return { pos: q.position, text: q.question, pillar: q.pillar, feedback: q.feedback,
        options: ord.map((i) => q.options[i]),
        chosen: chosen === null ? null : ord.indexOf(chosen), correct: ord.indexOf(q.correct_idx),
        is_correct: chosen === q.correct_idx, bookmarked: !!x?.bookmarked };
    }),
  };
}

// Grade open attempts whose time ran out (plus the grace), so they never sit "in progress" after the deadline.
async function sweepExpired(filter: { email?: string; codes?: string[] }) {
  let q = sb.from("sim_attempts").select("*").eq("status", "open").not("deadline_at", "is", null)
    .lt("deadline_at", new Date(Date.now() - GRACE_MS).toISOString());
  if (filter.email) q = q.eq("email", filter.email);
  if (filter.codes) q = q.in("test_code", filter.codes);
  const { data } = await q;
  for (const a of data ?? []) await grade(a, true);
}

// ---------- admin: import ----------
function validateBundle(tests: any[], questions: any[]) {
  const errs: string[] = [];
  const codes = new Set<string>();
  for (const t of tests) {
    if (!t.code || !/^[a-z0-9-]+$/.test(t.code)) errs.push(`test code "${t.code}" invalid (lowercase letters, digits, dashes)`);
    if (!t.title) errs.push(`${t.code}: title missing`);
    if (!["CMRP", "CAMA", "PMP"].includes(t.program)) errs.push(`${t.code}: program must be CMRP, CAMA or PMP`);
    if (!["mock", "quiz"].includes(t.kind)) errs.push(`${t.code}: kind must be mock or quiz`);
    if (!(Number(t.time_limit_min) >= 0)) errs.push(`${t.code}: time_limit_min must be 0 or more`);
    if (!(Number(t.pass_pct) > 0 && Number(t.pass_pct) <= 100)) errs.push(`${t.code}: pass_pct must be 1 to 100`);
    codes.add(t.code);
  }
  const seen = new Set<string>(); const per: Record<string, number> = {};
  for (const q of questions) {
    const k = `${q.test_code}#${q.position}`;
    if (!codes.has(q.test_code)) errs.push(`question ${k}: test_code not in the tests file`);
    if (seen.has(k)) errs.push(`question ${k}: duplicate position`); seen.add(k);
    if (!q.question) errs.push(`question ${k}: text missing`);
    if (!Array.isArray(q.options) || q.options.length < 2) errs.push(`question ${k}: at least 2 options`);
    if (!(q.correct_idx >= 0 && q.correct_idx < (q.options?.length ?? 0))) errs.push(`question ${k}: correct answer not among the options`);
    per[q.test_code] = (per[q.test_code] ?? 0) + 1;
  }
  for (const t of tests) {
    if (!per[t.code]) errs.push(`${t.code}: no questions`);
    else if (t.question_count && Number(t.question_count) !== per[t.code]) errs.push(`${t.code}: question_count says ${t.question_count}, file has ${per[t.code]}`);
  }
  return errs;
}

async function importBundle(tests: any[], questions: any[], dry: boolean) {
  const errs = validateBundle(tests, questions);
  if (errs.length) return { ok: false, errors: errs.slice(0, 50), error_count: errs.length };
  const codes = tests.map((t) => t.code);
  await sweepExpired({ codes });
  const { data: open } = await sb.from("sim_attempts").select("test_code").in("test_code", codes).eq("status", "open");
  if (open?.length) return { ok: false, errors: [`open attempts on ${[...new Set(open.map((o: any) => o.test_code))].join(", ")}: wait until they are submitted`] };
  const summary = tests.map((t) => ({ code: t.code, questions: questions.filter((q) => q.test_code === t.code).length }));
  if (dry) return { ok: true, dry: true, summary };
  const now = new Date().toISOString();
  const { error: e1 } = await sb.from("sim_tests").upsert(tests.map((t, i) => ({
    code: t.code, title: t.title, program: t.program, kind: t.kind, time_limit_min: Number(t.time_limit_min),
    pass_pct: Number(t.pass_pct), shuffle_options: t.shuffle_options !== false, classmarker_test_id: t.classmarker_test_id || null,
    sort_order: Number(t.sort_order ?? i + 1), active: t.active !== false, updated_at: now })));
  if (e1) throw e1;
  for (const code of codes) {
    const { error } = await sb.from("sim_questions").delete().eq("test_code", code); if (error) throw error;
  }
  const rows = questions.map((q) => ({ test_code: q.test_code, position: Number(q.position), cm_question_id: q.cm_question_id || null,
    pillar: q.pillar || null, question: q.question, options: q.options, correct_idx: Number(q.correct_idx),
    feedback: q.feedback || null, points: Number(q.points || 1) }));
  for (let i = 0; i < rows.length; i += 400) {
    const { error } = await sb.from("sim_questions").insert(rows.slice(i, i + 400)); if (error) throw error;
  }
  return { ok: true, summary };
}

async function importFromRepo(ref: string, file: string, keyName: string, dry: boolean) {
  const url = `https://raw.githubusercontent.com/thecertifyhub/ascend-pdf/${ref}/sim/${file}`;
  const r = await fetch(url); if (!r.ok) throw new Http(400, `fetch ${url}: ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  const { data: kr } = await sb.from("sim_settings").select("v").eq("k", keyName).single();
  const keyBytes = Uint8Array.from(atob(kr!.v), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  const ds = new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"));
  const bundle = JSON.parse(await new Response(ds).text());
  return await importBundle(bundle.tests, bundle.questions, dry);
}

// ---------- handler ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");

    if (action === "import_bank") {
      const s = req.headers.get("x-engine-secret");
      const { data: st } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
      if (!s || s !== st?.engine_secret) return j({ error: "unauthorized" }, 401);
      return j(await importFromRepo(body.ref, body.file ?? "bank_v1.enc", body.key ?? "bank_key_v1", !!body.dry));
    }

    // Server-side test runs (engine secret, from SQL only): act as a test email listed in sim_settings.test_emails.
    let me: { email: string; admin: boolean; metaName?: string | null };
    let testLocks = false; // test runs can ask to see locks as a client would
    const eng = req.headers.get("x-engine-secret");
    if (eng && body.as_email) {
      const { data: st } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
      const { data: te } = await sb.from("sim_settings").select("v").eq("k", "test_emails").maybeSingle();
      const list = (te?.v ?? "").split(",").map((x: string) => x.trim().toLowerCase());
      if (eng !== st?.engine_secret || !list.includes(String(body.as_email).toLowerCase())) return j({ error: "unauthorized" }, 401);
      me = { email: String(body.as_email).toLowerCase(), admin: false };
      if (body.check_locks) testLocks = true;
    } else me = await caller(req);

    if (action === "me") {
      await sweepExpired({ email: me.email });
      const acc = await allowedPrograms(me.email, me.admin);
      const { data: tests } = await sb.from("sim_tests").select("*")
        .eq("active", true).in("program", acc.programs.length ? acc.programs : ["none"]).order("sort_order");
      const locks = await lockState(me.email, me.admin || (acc.test && !testLocks), (tests ?? []) as Test[]);
      const counts: Record<string, number> = {};
      for (const t of tests ?? []) {
        const { count } = await sb.from("sim_questions").select("position", { count: "exact", head: true }).eq("test_code", t.code);
        counts[t.code] = count ?? 0;
      }
      const { data: atts } = await sb.from("sim_attempts").select("id,test_code,attempt_number,status,started_at,deadline_at,submitted_at,score_pct,passed")
        .eq("email", me.email).order("started_at", { ascending: false });
      // Greeting name: client record, else the login's profile name, else the first part of the email (christian.dimene -> Christian).
      let name = acc.name;
      if (!name) {
        for (const prog of ["CMRP", "CAMA", "PMP"]) { const id = await identity(me.email, prog); if (id.name) { name = id.name; break; } }
      }
      if (!name) {
        const { data: bc } = await sb.from("p3b_clients").select("first_name").eq("email", me.email).limit(1).maybeSingle();
        name = bc?.first_name || me.metaName || null;
      }
      if (!name) { const w = me.email.split("@")[0].split(/[._-]/)[0]; name = w ? w[0].toUpperCase() + w.slice(1) : null; }
      return j({ email: me.email, admin: me.admin, name, pilot: acc.pilot, programs: acc.programs,
        tests: (tests ?? []).map((t: any) => ({ code: t.code, title: t.title, program: t.program, kind: t.kind, time_limit_min: t.time_limit_min,
          pass_pct: t.pass_pct, sort_order: t.sort_order, classmarker_test_id: t.classmarker_test_id, question_count: counts[t.code], locked: locks[t.code]?.locked ?? false,
          lock_reason: locks[t.code]?.reason ?? null })), attempts: atts ?? [] });
    }

    if (action === "start") {
      const t = await getTest(String(body.test));
      const acc = await allowedPrograms(me.email, me.admin);
      if (!acc.programs.includes(t.program)) throw new Http(403, "not enrolled for this test");
      const lk = (await lockState(me.email, me.admin || (acc.test && !testLocks), [t]))[t.code];
      const { data: openNow } = await sb.from("sim_attempts").select("id").eq("email", me.email).eq("test_code", t.code).eq("status", "open").maybeSingle();
      if (lk?.locked && !openNow) throw new Http(403, lk.reason ?? "this exam is not open yet");
      const { data: open } = await sb.from("sim_attempts").select("*").eq("email", me.email).eq("test_code", t.code).eq("status", "open").maybeSingle();
      if (open) {
        if (expired(open, GRACE_MS)) { const g = await grade(open, true); return j({ expired_submitted: g.id }); }
        return j(await startPayload(open, t));
      }
      const qs = await getQuestions(t.code);
      if (!qs.length) throw new Http(400, "this test has no questions yet");
      const id = await identity(me.email, t.program);
      const n = await priorAttempts(me.email, id.p3_id, t);
      const orders: Record<string, number[]> = {};
      const { data: last } = await sb.from("sim_attempts").select("option_orders").eq("email", me.email).eq("test_code", t.code)
        .order("started_at", { ascending: false }).limit(1).maybeSingle();
      const prevOrders = (last?.option_orders ?? {}) as Record<string, number[]>;
      for (const q of qs) orders[String(q.position)] = t.shuffle_options ? optionOrder(q.options, prevOrders[String(q.position)], q.correct_idx) : q.options.map((_, i) => i);
      const now = Date.now();
      const { data: a, error } = await sb.from("sim_attempts").insert({
        test_code: t.code, email: me.email, client_ref: id.p3_id, attempt_number: n + 1, option_orders: orders,
        started_at: new Date(now).toISOString(),
        deadline_at: t.time_limit_min > 0 ? new Date(now + t.time_limit_min * 60_000).toISOString() : null,
      }).select("*").single();
      if (error) {
        // two tabs starting at once: return the attempt the other tab created
        const { data: again } = await sb.from("sim_attempts").select("*").eq("email", me.email).eq("test_code", t.code).eq("status", "open").maybeSingle();
        if (again) return j(await startPayload(again, t));
        throw error;
      }
      return j(await startPayload(a, t));
    }

    if (action === "save") {
      const a = await loadAttempt(String(body.attempt), me.email, false);
      if (a.status !== "open") throw new Http(409, "attempt already submitted");
      if (expired(a, GRACE_MS)) throw new Http(409, "time is up");
      const pos = Number(body.pos);
      const ord = (a.option_orders as Record<string, number[]>)[String(pos)];
      if (!ord) throw new Http(400, "bad question");
      const row: any = { attempt_id: a.id, position: pos, updated_at: new Date().toISOString() };
      if ("choice" in body) {
        if (body.choice !== null && !(Number.isInteger(body.choice) && body.choice >= 0 && body.choice < ord.length)) throw new Http(400, "bad choice");
        row.choice_idx = body.choice === null ? null : ord[body.choice];
      }
      if ("bookmarked" in body) row.bookmarked = !!body.bookmarked;
      // Partial upsert: only the fields sent are written, so a bookmark and an answer saved at the same time never overwrite each other.
      const { error } = await sb.from("sim_answers").upsert(row, { onConflict: "attempt_id,position" });
      if (error) throw error;
      return j({ ok: true, server_now: new Date().toISOString() });
    }

    if (action === "submit") {
      const a = await loadAttempt(String(body.attempt), me.email, false);
      if (a.status === "submitted") return j({ ok: true, attempt_id: a.id, already: true });
      if (!expired(a)) {
        const total = Object.keys(a.option_orders).length;
        const { count } = await sb.from("sim_answers").select("position", { count: "exact", head: true })
          .eq("attempt_id", a.id).not("choice_idx", "is", null);
        if ((count ?? 0) < total) return j({ ok: false, reason: "unanswered", answered: count ?? 0, total }, 409);
      }
      const g = await grade(a, expired(a));
      return j({ ok: true, attempt_id: g.id });
    }

    if (action === "result") {
      const a = await loadAttempt(String(body.attempt), me.email, me.admin);
      if (a.status !== "submitted") {
        if (expired(a, GRACE_MS)) await grade(a, true); else throw new Http(409, "attempt not submitted yet");
      }
      return j(await resultPayload((await sb.from("sim_attempts").select("*").eq("id", a.id).single()).data));
    }

    // ----- admin -----
    if (!me.admin) throw new Http(403, "admin only");

    if (action === "admin_overview") {
      await sweepExpired({});
      const { data: tests } = await sb.from("sim_tests").select("*").order("sort_order");
      const { data: qc } = await sb.rpc("sim_question_counts");
      const { data: pilot } = await sb.from("sim_pilot").select("*").order("added_at");
      const { data: atts } = await sb.from("sim_attempts").select("id,test_code,email,attempt_number,status,started_at,submitted_at,score_pct,passed,auto_submitted")
        .order("started_at", { ascending: false }).limit(300);
      return j({ tests, question_counts: qc, pilot, attempts: atts });
    }
    if (action === "admin_upload") return j(await importBundle(body.tests ?? [], body.questions ?? [], !!body.dry));
    if (action === "admin_pilot") {
      const email = String(body.email ?? "").toLowerCase().trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Http(400, "email not valid");
      if (body.remove) await sb.from("sim_pilot").delete().eq("email", email);
      else await sb.from("sim_pilot").upsert({ email, note: body.note ?? null });
      return j({ ok: true });
    }
    if (action === "admin_unlock_rule") {
      const rule = body.rule ?? null;
      if (rule !== null && (typeof rule !== "object" || (rule.min_week !== undefined && !(Number(rule.min_week) >= 0)) || (rule.passed !== undefined && !Array.isArray(rule.passed))))
        throw new Http(400, "rule not valid");
      await sb.from("sim_tests").update({ unlock_rule: rule, updated_at: new Date().toISOString() }).eq("code", String(body.code));
      return j({ ok: true });
    }
    if (action === "admin_test_active") {
      await sb.from("sim_tests").update({ active: !!body.active, updated_at: new Date().toISOString() }).eq("code", String(body.code));
      return j({ ok: true });
    }
    if (action === "admin_export") {
      const t = (await sb.from("sim_tests").select("*").eq("code", String(body.code)).single()).data;
      return j({ test: t, questions: await getQuestions(String(body.code)) });
    }
    throw new Http(400, "unknown action");
  } catch (e) {
    if (e instanceof Http) return j({ error: e.message }, e.status);
    console.error(e);
    return j({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
