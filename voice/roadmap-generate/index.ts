// roadmap-generate: turns one roadmap_requests row into a draft for review.
// POST {"request_id": "<uuid>"}. Only rows in status received (or error, for a retry) are processed.
// Secrets: ANTHROPIC_API_KEY (set by Christian), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (built in).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";
import { checkOutput, selectDimensions, roiLine, bandOf, normalize, Issue } from "./checks.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const KEY = Deno.env.get("ANTHROPIC_API_KEY");
const ORDER = ["specialist", "supervisor", "planner", "reliability_engineer", "manager", "asset_management"];

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function bytesToB64(u: Uint8Array): string {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

async function claude(model: string, system: string, content: any, maxTokens = 8000): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Claude API ${r.status}: ${j?.error?.message || JSON.stringify(j).slice(0, 300)}`);
  return (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
}

function parseJson(s: string): any {
  const t = s.trim().replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  return JSON.parse(t.slice(a, b + 1));
}

async function getJson(model: string, system: string, content: any[]): Promise<any> {
  const raw = await claude(model, system, content);
  try { return parseJson(raw); } catch (e) {
    const fixed = await claude(model, system, [...content, { type: "text", text: "Your previous answer was not valid JSON (" + String((e as Error).message) + "). Here it is:\n" + raw + "\n\nReturn the same content as one complete, valid JSON object. Escape any double quote inside a string. No prose." }]);
    return parseJson(fixed);
  }
}

async function resumeText(req: any, model: string): Promise<string> {
  if (req.resume_text && req.resume_text.trim().length > 200) return req.resume_text;
  if (!req.resume_path) throw new Error("no resume_path and no resume_text");
  let bytes: Uint8Array;
  if (req.resume_path.startsWith("pr:")) {
    const { data: pr } = await sb.from("positioning_reports").select("resume_b64").eq("id", req.resume_path.slice(3)).single();
    if (!pr?.resume_b64) throw new Error("positioning report resume not found");
    bytes = b64ToBytes(String(pr.resume_b64).replace(/^data:[^,]+,/, ""));
  } else {
    const { data, error } = await sb.storage.from("roadmap-resumes").download(req.resume_path);
    if (error || !data) throw new Error(`resume download: ${error?.message}`);
    bytes = new Uint8Array(await data.arrayBuffer());
  }
  const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50;
  let text = "";
  if (isPdf) {
    const pdf = await getDocumentProxy(bytes);
    const r = await extractText(pdf, { mergePages: true });
    text = String(r.text || "");
    if (text.replace(/\s/g, "").length < 300) {
      text = await claude(model, "Transcribe the document verbatim as plain text. No commentary.", [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: bytesToB64(bytes) } },
        { type: "text", text: "Transcribe this resume verbatim." },
      ]);
    }
  } else {
    const files = unzipSync(bytes);
    const xml = strFromU8(files["word/document.xml"] || new Uint8Array());
    text = xml.replace(/<w:tab\/>/g, "\t").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&quot;/g, '"');
  }
  text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 200) throw new Error("resume text too short after extraction");
  await sb.from("roadmap_requests").update({ resume_text: text }).eq("id", req.id);
  return text;
}

// CAMA roadmap (Dec 6, 2026): a lead who already holds the CMRP gets a CAMA roadmap. Holding = the credential is listed,
// not "CMRP candidate", "in progress", "preparing", "en cours"... The reviewer can switch the program (review page).
export function holdsCmrp(text: string): boolean {
  const re = /\bCMRP\b|Certified Maintenance (?:and|&) Reliability Professional/gi;
  const NOT = /(candidate|candidat|in progress|en cours|preparing|préparation|preparation|pursuing|studying|expected|ongoing|planned|prévu|vis[ée]|target|objectif|aspiring|working toward|towards)/i;
  let m: RegExpExecArray | null, held = false;
  while ((m = re.exec(text))) {
    const around = text.slice(Math.max(0, m.index - 45), m.index + m[0].length + 45);
    if (!NOT.test(around)) { held = true; break; }
  }
  return held;
}

// Pricing region by the country the lead lives in today (Dec 11, 2026, Christian): Canada -> CA; United States,
// Europe and Australia -> US; Africa, the Middle East and any other country -> AF. With no country, the phone decides:
// +1 keeps the current region, a European (3x, 4x) or Australian (+61) code -> US, any other code -> AF.
const US_PRICE = new Set(("GB UK IE FR BE NL LU DE AT CH LI IT SM VA MT ES PT AD MC DK NO SE FI IS FO GL EE LV LT PL CZ SK HU " +
  "SI HR BA RS ME MK AL XK GR CY BG RO MD UA BY RU GI GG JE IM AU").split(" "));
function priceRegionFor(country: string | null | undefined, phone: string | null | undefined, current: string): string {
  const c = String(country || "").trim().toUpperCase();
  if (c === "CA" || c === "US") return c;
  if (c) return US_PRICE.has(c) ? "US" : "AF";
  const t = String(phone || "").replace(/[^\d+]/g, "");
  const code = t.startsWith("+") ? t.slice(1) : t.startsWith("00") ? t.slice(2) : "";
  if (!code || code.startsWith("1")) return current || "CA";
  return /^([34]|61)/.test(code) ? "US" : "AF";
}

async function run(id: string) {
  const { data: req } = await sb.from("roadmap_requests").select("*").eq("id", id).single();
  if (!req) throw new Error("request not found");
  // Pricing region (Dec 11, 2026): set by where the lead lives TODAY, not by the target location.
  //   Canada -> CA price; United States, Europe, Australia -> US price; Africa, the Middle East and any other country -> AF price.
  // Before the model reads the resume, the phone gives a provisional region (non +1 code); the country read from the
  // resume (current_country) then sets the final one, after generation (see priceRegionFor below).
  const intl = (() => { const t = String(req.phone || "").replace(/[^\d+]/g, "");
    return t.startsWith("+") ? !t.startsWith("+1") : t.startsWith("00") ? !t.startsWith("001") : false; })();
  const provisional = priceRegionFor(null, req.phone, req.region);
  if (provisional !== req.region) {
    req.region = provisional;
    await sb.from("roadmap_requests").update({ region: provisional }).eq("id", id);
  }
  const [{ data: settings }, { data: rules }, { data: roles }, { data: wages }, { data: outlook }, { data: prices }] = await Promise.all([
    sb.from("roadmap_machine_settings").select("*").eq("id", 1).single(),
    sb.from("generator_rules").select("*").eq("active", true).eq("program", "CMRP").order("version", { ascending: false }).limit(1).single(),
    sb.from("role_map").select("*"),
    sb.from("market_wages").select("*"),
    sb.from("market_outlook").select("*"),
    sb.from("roadmap_prices").select("*"),
  ]);
  const { data: titles } = await sb.from("title_wages").select("*");
  const since = new Date(Date.now() - 183 * 864e5).toISOString().slice(0, 10);
  const { data: postings } = await sb.from("market_postings").select("role_key,province,annual_mid,collected_on").eq("active", true).gte("collected_on", since);
  const model = settings?.generator_model || "claude-opus-5-5";
  const lang = req.language === "FR" ? "FR" : "EN";
  const text = await resumeText(req, model);
  const program: "CMRP" | "CAMA" = req.program === "CAMA" || req.program === "CMRP" ? req.program : (holdsCmrp(text) ? "CAMA" : "CMRP");
  // CAMA rules overlay: versioned in the repo next to this file (cama_rules.md), read from the same commit
  let camaRules: { rules_text: string; version: string } | null = null;
  if (program === "CAMA") {
    const r = await fetch(new URL("./cama_rules.md", import.meta.url));
    if (!r.ok) throw new Error("CAMA roadmap: cannot read cama_rules.md (" + r.status + ")");
    const t = await r.text();
    camaRules = { rules_text: t, version: (t.match(/version (\d+)/) || [])[1] || "1" };
  }

  // Codes are Canadian NOC codes; US rows (region "US", BLS data) reuse the NOC code of the equivalent occupation.
  const occupations = [...new Map((wages || []).filter((w: any) => w.region !== "US").map((w: any) => [w.occupation_code, w.occupation_title])).entries()]
    .map(([code, title]) => ({ code, title }));
  const regionsAvailable = [...new Set((wages || []).map((w: any) => w.region))];

  const familyLabel = (k: string | null) => { const r = (roles || []).find((x: any) => x.family === k); return r ? (lang === "FR" ? r.label_fr : r.label_en) : null; };
  const input = {
    language: lang,
    form: {
      target_role_family: req.target_family || "other",
      // A role picked from the list is sent as its label ("Maintenance planner"), never as the family key ("planner"). Dec 1, 2026.
      target_title_in_lead_words: req.target_title || familyLabel(req.target_role) || req.target_role || null,
      target_industry: req.target_industry, target_location: req.target_location,
      works_in_mr_today: req.in_mr, pricing_region: req.region, va_note: req.note,
    },
    role_families: (roles || []).map((r: any) => ({ family: r.family, rung: r.rung, label: lang === "FR" ? r.label_fr : r.label_en, profile: r.dimension_profile })),
    available_occupations: occupations,
    available_job_titles: [...new Map((titles || []).map((t: any) => [t.title_key, t.title_en])).entries()].map(([key, title]) => ({ key, title })),
    available_market_regions: regionsAvailable,
    resume_text: text,
  };
  const extra = `\n\n## Extra output keys (code uses them to pick market rows)\n- current_occupation_code: the code from available_occupations for the person's CURRENT job at their real level (trade or technician code unless an engineering degree or licence is in the resume). It must be the same occupation, not a related one: a design or engineering technician is not a tradesperson, an electrical technician is not an industrial electrician. If no listed code is the same occupation, return null with a flag (code "no_current_occupation"). Classify the current job the way Statistics Canada NOC 2021 would: by duties and level, not by title words. An engineering graduate working as a maintenance, repair, reliability or plant engineer is in the engineering code of their discipline (mechanical 21301, electrical 21310). An industrial, manufacturing, production, process, methods or planning engineer is 21321. A team lead or supervisor who directs production workers is in the matching production supervisor code when it is listed; one who directs maintenance tradespeople is 72020. A plant, operations or production manager in manufacturing is 90010.\n- current_title_key: the key from available_job_titles whose title is the SAME job as the person's CURRENT job (same title and same kind of work, e.g. an operations manager in manufacturing is "operations_manager"), or null when none is the same job. Never pick a higher or lower job.\n- in_role: true if the person still holds their most recent job today (no end date, or "Present"/"Current"/"Aujourd'hui"); false if that job has a past end date or the resume or note says they are between jobs. When false, today.current_title and today.employer describe the most recent job and add a flag (code "not_in_role").\n- current_country: two-letter country code of the country where the person LIVES today. Read it in this order: (1) the location under the name in the resume or LinkedIn header, or the contact address (a LinkedIn PDF shows it right after the headline, e.g. "Saint-Augustin-de-Desmaures, Québec, Canada"); (2) a phone number with a country code in the contact details; (3) only if neither exists, the country of the current or most recent job. Someone whose latest job is abroad but whose header says Canada lives in Canada (they moved, or the job line is not updated).\n- market_regions: 1 or 2 codes from available_market_regions matching the target location (and a second region only if the form or note names one). "CA" means Canada national. "US" means United States national (use it for any target location in the US; there are no US state rows). Empty if the target location is outside Canada and the US (flag "no_market_data").\npillars[].name is always the English pillar name exactly as listed (it is a key, not shown). Write all lead-facing text in ${lang === "FR" ? "French" : "English"}.`;
  const system = rules!.rules_text + extra + (camaRules ? "\n\n" + camaRules.rules_text : "");

  const byFam = (f: string) => (roles || []).find((r: any) => r.family === f);
  const family = byFam(req.target_family);
  const base = [{ type: "text", text: JSON.stringify(input) }];
  let out = normalize(await getJson(model, system, base), lang, program);
  const fixLabel = (o: any) => {
    const t = o?.target; if (t && familyLabel(t.target_role_label)) t.target_role_label = familyLabel(t.target_role_label);
    const sv = o?.script_vars; if (sv && familyLabel(sv.target_role)) sv.target_role = familyLabel(sv.target_role);   // spoken in the narration
    return o;
  };
  out = fixLabel(out);
  const fam = family || byFam(out?.target?.target_family);
  const profile: number[] = (program === "CAMA" ? fam?.cama_profile : fam?.dimension_profile) || [];

  // Wage slide (rules of Nov 24, 2026):
  // 1. The slide is always about the role the lead asked for. It never switches to another role.
  // 2. The "today" figure uses the lead's real current occupation. If that occupation is not in the wage table
  //    (current_occupation_code null), there is no today figure: the slide shows the target pay range.
  // 3. A gap is shown only when the target pays at least MIN_GAP_YEAR more than today in every region shown;
  //    otherwise the slide shows the target pay range (a small or negative gap is not a selling point).
  const MIN_GAP_YEAR = 5000, HOURS_YEAR = 2080;
  const marketBlock = () => {
    // Target outside Canada and the US: no market rows, even if the model filled a region (Dec 1, 2026).
    const noMarket = (out.flags || []).some((f: any) => f?.code === "no_market_data");
    const regs: string[] = noMarket ? [] : (out.market_regions || []).filter((r: string) => regionsAvailable.includes(r));
    // The market country is the US when the rows are US rows, otherwise Canada; "abroad" = working in another country today.
    const mktCountry = regs.includes("US") ? "US" : "CA";
    const abroad = !!out.current_country && String(out.current_country).toUpperCase() !== mktCountry;
    const cur: string | null = abroad ? null : (out.current_occupation_code || null);
    const w = (code: string | null, r: string) => code ? ((wages || []).find((x: any) => x.occupation_code === code && x.region === r) || null) : null;
    const curFam = byFam(out?.today?.current_family);
    // Dec 3, 2026: a vice-president / C-level target sits above the role ladder. The ladder family stays "manager",
    // but the wage row is the senior-manager occupation (NOC 00015) when the wage table has it.
    const tgtLabel = String(out?.target?.target_role_label || req.target_title || "");
    const EXEC = /\b(vp|v\.p\.|svp|evp|vice[- ]?pr[eé]sident(e)?|chief\b|president|pr[eé]sident(e)?|ceo|coo|cto|cfo)\b/i;
    const execRow = EXEC.test(tgtLabel) && (wages || []).some((x: any) => x.occupation_code === "00015");
    const chosen = execRow ? { ...(fam || {}), family: "senior_manager", occupation_code: "00015" } : (fam || null);
    let rows = chosen ? regs.map((r) => ({ region: r, current: w(cur, r), target: w(chosen.occupation_code, r) })).filter((x) => x.target) : [];
    // No row for the target in the lead's province or state: fall back to the national figure (CA or US).
    // A target outside Canada and the US also lands here and gets the Canadian national figures (Christian, Dec 3, 2026):
    // for a lead living in Africa they are presented as an international benchmark (benchmark flag below).
    if (chosen && !rows.length && !regs.includes(mktCountry)) {
      const t = w(chosen.occupation_code, mktCountry);
      if (t) { regs.splice(0, regs.length, mktCountry); rows = [{ region: mktCountry, current: w(cur, mktCountry), target: t }]; }
    }
    let variant = "range";
    let why = "";
    if (abroad) why = "current_abroad";
    else if (!cur) why = "no_current_match";
    else if (chosen && chosen.occupation_code === cur) why = "same_occupation";
    else if (rows.length && rows.every((x) => x.current)) {
      const gaps = rows.map((x) => (Number(x.target.median) - Number(x.current.median)) * HOURS_YEAR);
      if (gaps.every((g) => g >= MIN_GAP_YEAR)) variant = "gap";
      else why = gaps.some((g) => g <= 0) ? "pays_no_more" : "small_gap";
    } else if (rows.length) why = "no_current_wage";
    if (variant === "range") rows = rows.map((x) => ({ ...x, current: null }));
    // Dec 3, 2026: when the government occupation data cannot show a gap (same occupation, target paying no more,
    // small gap, or no code for today's job), use job-title salaries (Indeed Canada) for BOTH sides, Canada national.
    // Never mixes sources inside one gap. Only when the title data shows at least MIN_GAP_YEAR.
    let dataSource = "government";
    let titleKeys: any = null;
    const TITLE_OF: Record<string, string> = { planner: "maintenance_planner", supervisor: "maintenance_supervisor", manager: "maintenance_manager",
      reliability_engineer: "reliability_engineer", senior_manager: "vp_operations" };
    if (variant === "range" && !abroad && mktCountry === "CA" && rows.length && ["same_occupation", "pays_no_more", "small_gap", "no_current_match", "no_current_wage"].includes(why)) {
      const tw = (k: string | null) => k ? (titles || []).find((t: any) => t.title_key === k && t.region === "CA") || null : null;
      const tc = tw(out.current_title_key || null), tt = tw(TITLE_OF[chosen?.family || ""] || null);
      // 1) industrial job postings (posted salary ranges), the lead's province first, then all of Canada; at least 10 postings per role
      const MIN_POSTINGS = 10;
      const pst = (role: string, prov: string | null) => {
        const xs = (postings || []).filter((p: any) => p.role_key === role && (!prov || p.province === prov)).map((p: any) => Number(p.annual_mid)).sort((a: number, b: number) => a - b);
        const ds = (postings || []).filter((p: any) => p.role_key === role && (!prov || p.province === prov)).map((p: any) => String(p.collected_on)).sort();
        if (!xs.length) return null;
        const mid = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
        return { n: xs.length, annual: mid, from: ds[0], to: ds[ds.length - 1] };
      };
      const prov0 = regs.find((r) => r !== "CA" && r !== "US") || null;
      let posted: any = null;
      if (tc && tt && tc.title_key !== tt.title_key) {
        for (const pv of [prov0, null]) {
          if (pv === undefined) continue;
          const a = pst(tc.title_key, pv), b = pst(tt.title_key, pv);
          if (a && b && a.n >= MIN_POSTINGS && b.n >= MIN_POSTINGS) { posted = { a, b, region: pv || "CA" }; break; }
          if (!prov0) break;
        }
      }
      if (posted && posted.b.annual - posted.a.annual >= MIN_GAP_YEAR) {
        const pRow = (t: any, st: any) => ({ occupation_code: t.title_key, occupation_title: t.title_en, title_fr: t.title_fr, region: posted.region, currency: "CAD",
          median: Math.round(st.annual / HOURS_YEAR * 100) / 100, annual: st.annual, low: null, high: null, period: String(st.to).slice(0, 4),
          sample_n: st.n, window: { from: st.from, to: st.to }, source: "Industrial job postings (Indeed, ZipRecruiter)" });
        rows = [{ region: posted.region, current: pRow(tc, posted.a), target: pRow(tt, posted.b) }];
        regs.splice(0, regs.length, posted.region);
        variant = "gap"; dataSource = "job_postings"; titleKeys = { current: tc.title_key, target: tt.title_key, government_reason: why }; why = "";
      } else if (tc && tt && tc.title_key !== tt.title_key && Number(tt.annual) - Number(tc.annual) >= MIN_GAP_YEAR) {
        const toRow = (t: any) => ({ occupation_code: t.title_key, occupation_title: t.title_en, title_fr: t.title_fr, region: "CA", currency: "CAD",
          median: Math.round(Number(t.annual) / HOURS_YEAR * 100) / 100, annual: Number(t.annual), low: null, high: null,
          period: String(t.updated || "").slice(0, 4), source: t.source, source_url: t.source_url, sample_n: t.sample_n, retrieved_at: t.retrieved_at });
        rows = [{ region: "CA", current: toRow(tc), target: toRow(tt) }];
        regs.splice(0, regs.length, "CA");
        variant = "gap"; dataSource = "job_titles"; titleKeys = { current: tc.title_key, target: tt.title_key, government_reason: why }; why = "";
      }
    }
    // Lead living in Africa (Africa price): the Canadian or US figures are an international benchmark, and the
    // narration says so at the start of the market slide (Dec 3, 2026).
    // Dec 11, 2026: a lead living outside Canada and the US on the US price (Europe, Australia) gets a neutral reference
    // sentence ("intl"), not the Africa wording.
    const ccNow = String(out.current_country || "").toUpperCase();
    const livesAbroad = ccNow ? !["CA", "US"].includes(ccNow) : intl;
    const benchmark: boolean | "intl" = rows.length === 0 || !livesAbroad ? false : req.region === "AF" ? true : "intl";
    return { benchmark, regions: regs, current_code: cur, current_country: out.current_country || null, abroad, current_family: curFam?.family || null,
      country: mktCountry, stated_family: fam?.family || null, wage_family: chosen?.family || null, target_code: chosen?.occupation_code || null, variant, range_reason: why || null, data_source: dataSource, title_keys: titleKeys, rows };
  };
  const marketNumbers = (wages || []).flatMap((w: any) => [w.median, w.low, w.high].map(String))
    .concat((outlook || []).flatMap((o: any) => [o.openings, o.seekers, o.retirement_openings].filter(Boolean).map(String)))
    .concat([...(wages || []), ...(outlook || [])].flatMap((x: any) => String(x.period || "").match(/\d{4}/g) || []));

  const ctx = { language: lang as "EN" | "FR", profile, resumeText: text, firstName: req.first_name, lastName: req.last_name, marketNumbers, program };
  let issues: Issue[] = checkOutput(out, ctx);
  let retried = false;
  const firstIssues = issues.length;
  if (issues.length) {
    retried = true;
    out = normalize(await getJson(model, system, [...base,
      { type: "text", text: "Your previous JSON:\n" + JSON.stringify(out) + "\n\nThese checks failed. Fix only these fields and return the full corrected JSON object:\n" + issues.map((i) => `- ${i.field}: ${i.reason}`).join("\n") }]), lang, program);
    out = fixLabel(out);
    issues = checkOutput(out, ctx);
  }

  // the final pricing region: the country the lead lives in today, read from the resume (Dec 11, 2026)
  const finalRegion = priceRegionFor(out.current_country, req.phone, req.region);
  if (finalRegion !== req.region) {
    req.region = finalRegion;
    await sb.from("roadmap_requests").update({ region: finalRegion }).eq("id", id);
  }
  const mb = marketBlock();
  const gapsHourly = mb.variant === "gap" ? mb.rows.map((r: any) => Number(r.target.median) - Number(r.current.median)) : [];
  const priceRow = (prices || []).find((p: any) => p.region === req.region);
  const wageCur = mb.rows[0]?.target?.currency || (mb.country === "US" ? "USD" : "CAD");
  const roi = priceRow && priceRow.currency === wageCur ? roiLine(gapsHourly, priceRow) : null;
  // Outlook data (COPS, Job Bank stars) is Canadian; US projections go to demand.us (below).
  const national = mb.country === "CA" && mb.rows.length ? (outlook || []).find((o: any) => o.occupation_code === mb.target_code && o.geography === "Canada") : null;
  // US (Dec 1, 2026): BLS Employment Projections, national. Kept apart (demand.us) so the narrated video roadmaps, which have
  // no US outlook script, are unchanged; the live-call page and the call deck show it.
  const usOutlook = mb.country === "US" && mb.rows.length ? (outlook || []).find((o: any) => o.occupation_code === mb.target_code && o.geography === "US") || null : null;
  const provincial = mb.country === "CA" && mb.rows.length ? (outlook || []).filter((o: any) => o.occupation_code === mb.target_code && mb.regions.includes(o.geography)) : [];
  const flags = [...(out.flags || []), ...issues.map((i) => ({ code: "check_failed", field: i.field, reason: i.reason, red: true }))];
  if (!mb.rows.length) flags.push({ code: "no_market_data", reason: "no wage rows for this target and location" });
  const RANGE_WHY: Record<string, string> = {
    current_abroad: `works outside ${mb.country === "US" ? "the US" : "Canada"} today (${mb.current_country}): no current-wage row`,
    no_current_match: "the current job is not in the wage table: no today figure",
    same_occupation: "the target is the same occupation as today",
    pays_no_more: "the target pays no more than today's occupation",
    small_gap: "the gap with today is under 5,000 a year",
    no_current_wage: "no wage row for today's occupation in these regions",
  };
  if (mb.rows.length && mb.variant === "range") flags.push({ code: mb.range_reason === "current_abroad" ? "current_abroad" : "target_range_only", reason: `${RANGE_WHY[mb.range_reason || ""] || "no gap"}: slide shows the ${mb.stated_family || "target"} pay range` });
  if (gapsHourly.some((g) => g <= 0)) flags.push({ code: "pay_cut_blocked", red: true, reason: "a non-positive gap reached the wage slide" });
  if (mb.variant === "gap" && gapsHourly.length && !roi) flags.push({ code: "roi_hidden", reason: "annual gap under 5,000, payback line not shown" });
  if (req.in_mr === false) flags.push({ code: "not_in_mr", reason: "lead says they do not work in maintenance or reliability today" });
  if (fam && out?.pillars?.length === 5) out.expected_dimensions = selectDimensions(profile, out.pillars.map((p: any) => p.score), program);
  (out.pillars || []).forEach((p: any) => { if (Number.isInteger(p.score)) p.status = bandOf(p.score); });
  // CAMA roadmap: the CMRP the lead holds is part of the way to an asset management credential, so the target
  // certification is always "in progress" (Christian, Dec 6, 2026)
  if (program === "CAMA") { out.requirements = { ...(out.requirements || {}), certification: "in_progress" }; out.cert_status = "in_progress"; }

  // Slide 2 wording: "Today, you work as" only when the lead still holds the job; otherwise "Your most recent role was".
  out.today = { ...(out.today || {}), in_role: out.in_role === false || (out.flags || []).some((f: any) => f?.code === "not_in_role") ? false : true };
  delete out.in_role;
  // One location: the narration reads today.location (the field shown and corrected on the review page).
  if (out.script_vars && out.today.location) out.script_vars.location = out.today.location;

  const draft = {
    ...out,
    program,
    market: { ...mb, periods: [...new Set(mb.rows.flatMap((r: any) => [r.current?.period, r.target?.period]).filter(Boolean))] },
    demand: { national: national || null, provincial, ...(usOutlook ? { us: usOutlook } : {}) },
    roi,
    prices: priceRow || null,
    meta: { model, generator_version: rules!.version, cama_rules_version: camaRules?.version ?? null, retried, first_pass_issues: firstIssues, checks_failed: issues.length },
  };
  await sb.from("roadmap_drafts").upsert({ request_id: id, json_generated: draft, flags, generated_at: new Date().toISOString() });
  await sb.from("roadmap_requests").update({ status: "to_review", program, generator_version: rules!.version, target_family: fam?.family || req.target_family, market_regions: mb.regions, error: null, updated_at: new Date().toISOString() }).eq("id", id);
}

Deno.serve(async (r) => {
  if (r.method !== "POST") return new Response("POST only", { status: 405 });
  if (!KEY) return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY secret missing" }), { status: 500 });
  const { request_id } = await r.json().catch(() => ({}));
  if (!request_id) return new Response("request_id required", { status: 400 });
  const { data: claimed } = await sb.from("roadmap_requests").select("id,attempts,status").eq("id", request_id).in("status", ["received", "error"]).lt("attempts", 3).maybeSingle();
  if (!claimed) return new Response(JSON.stringify({ skipped: true }), { status: 200 });
  await sb.from("roadmap_requests").update({ status: "generating", attempts: (claimed.attempts || 0) + 1, updated_at: new Date().toISOString() }).eq("id", request_id);
  const job = run(request_id).catch(async (e) => {
    await sb.from("roadmap_requests").update({ status: "error", error: String(e?.message || e).slice(0, 1000), updated_at: new Date().toISOString() }).eq("id", request_id);
  });
  // @ts-ignore EdgeRuntime is provided by Supabase
  EdgeRuntime.waitUntil(job);
  return new Response(JSON.stringify({ accepted: true }), { status: 202 });
});
