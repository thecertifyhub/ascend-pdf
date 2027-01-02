// payout-recorder (Dec 24, 2026): books each Stripe payout in Zoho Books and matches it to the bank feed.
//
// Model (agreed with Christian Dec 24, 2026): every Stripe payment is recorded in Zoho into a clearing account
// (Stripe Clearing for CAD, Stripe Clearing USD for USD) with the Stripe charge id as reference (Make scenarios
// Charger, Auto-Charge, Stripe Deposit Payment). For each payout created on or after CUTOVER this job:
//   1. reads the payout's balance transactions from Stripe (charges, fees, billing fees, refunds);
//   2. checks every charge in it has a Zoho payment in the clearing account (reference = charge id);
//      anything missing, a refund, a dispute or any other line -> the payout is HELD and reported, nothing posted;
//   3. books ONE expense (Bank Fees and Charges) paid from the clearing account for all Stripe fees, ref = payout id;
//   4. books ONE transfer clearing -> the bank account the payout was sent to (RBC CAD, RBC USD, or Wise USD from
//      Dec 26, 2026) for the payout amount, ref = payout id; the account comes from the payout's Stripe destination;
//   5. finds the payout's line on that account's bank feed (same amount, deposit, arrival date -2..+7 days) and matches it
//      to the transfer. If the line is not there yet, it tries again on the next run.
// Re-runs are safe: each step is stored in payout_postings and never repeated.
// Checks reported in the daily BILLING CHECK email (system-check reads the latest payout_recorder_runs row):
//   - payout held, or posted but unmatched after 5 days;
//   - Stripe charge (last 7 days) with no Zoho payment after 1 day;
//   - Zoho payment whose Stripe charge has another currency or another customer email;
//   - clearing account balance different from the Stripe balance (CAD: known 52.22 residual from 2025 excluded).
//
// Calls: POST header x-engine-secret (pr_settings.engine_secret)
//   {action:"run"}                 daily cron (payout_recorder_kick)
//   {action:"run", dry:true}       computes everything, posts nothing
//   {action:"plan", payout:"po_"}  what would be posted for one payout (any date), posts nothing
// Connect (one time): POST {action:"connect", key:<generator push key>, code:<Zoho grant code>}
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ACCOUNTS = "https://accounts.zohocloud.ca";
const BOOKS = "https://www.zohoapis.ca/books/v3";
const ORG = "110001634948";
const CUTOVER = Date.parse("2026-12-23T00:00:00-05:00") / 1000; // first payouts booked by this job: the two created Dec 23 (arriving Dec 29)
const ACC = {
  clearing: { cad: "66863000000014654", usd: "66863000001068046" } as Record<string, string>,
  fees: "66863000000000367",
  currency: { cad: "66863000000000087", usd: "66863000000000081" } as Record<string, string>,
};
// Zoho bank account per Stripe payout destination. Christian switched USD payouts from RBC USD to Wise USD on Dec 26, 2026.
// A payout to any other destination is held and flagged (a new bank account in Stripe needs a line here).
const BANK_BY_DEST: Record<string, [string, string]> = {
  ba_1TNXBQEHewLchXHtUszmlLxC: ["66863000000014638", "RBC CAD"],
  ba_1Rj684EHewLchXHtQ54i3tvA: ["66863000000036187", "RBC USD"],
  ba_1UqwtQEHewLchXHtwgHCSwIT: ["66863000001063297", "Wise USD"],
};
const CLEARING_CAD_RESIDUAL = 52.22; // 2025 setup residual, left for Mubeen (Dec 24, 2026)
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, x-engine-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const r2 = (n: number) => Math.round(n * 100) / 100;
const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
type Row = { section: string; item: string; problem: string };

// ---------- Stripe ----------
async function stripe(path: string) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const r = await fetch("https://api.stripe.com/v1/" + path, { headers: { Authorization: "Bearer " + key, "Stripe-Version": "2024-06-20" } });
  const j = await r.json();
  if (!r.ok) throw new Error("Stripe: " + (j?.error?.message ?? r.status));
  return j;
}
async function stripeAll(path: string, max = 500) {
  const out: any[] = []; let after = "";
  for (let i = 0; i < 20 && out.length < max; i++) {
    const j = await stripe(path + (path.includes("?") ? "&" : "?") + "limit=100" + (after ? "&starting_after=" + after : ""));
    out.push(...j.data);
    if (!j.has_more) break;
    after = j.data[j.data.length - 1].id;
  }
  return out;
}

// ---------- Zoho Books ----------
async function secret(name: string) {
  const { data } = await sb.rpc("service_secret", { p_name: name });
  return (data as string | null) ?? null;
}
const clientId = async () => Deno.env.get("ZOHO_SIGN_CLIENT_ID") || await secret("zoho_sign_client_id") || "";
const clientSecret = async () => Deno.env.get("ZOHO_SIGN_CLIENT_SECRET") || await secret("zoho_sign_client_secret") || "";
let TOKEN = "";
async function token() {
  if (TOKEN) return TOKEN;
  const rt = await secret("zoho_books_refresh_token");
  if (!rt) throw new Error("Zoho Books is not connected yet (no refresh token).");
  const r = await fetch(ACCOUNTS + "/oauth/v2/token", { method: "POST",
    body: new URLSearchParams({ grant_type: "refresh_token", client_id: await clientId(), client_secret: await clientSecret(), refresh_token: rt }) });
  const j = await r.json();
  if (!j.access_token) throw new Error("Zoho token refused: " + (j.error ?? r.status));
  TOKEN = j.access_token; return TOKEN;
}
async function books(method: string, path: string, body?: unknown, query: Record<string, string> = {}) {
  const q = new URLSearchParams({ organization_id: ORG, ...query });
  const init: RequestInit = { method, headers: { Authorization: "Zoho-oauthtoken " + await token() } };
  if (body !== undefined) {
    (init.headers as Record<string, string>)["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
    init.body = new URLSearchParams({ JSONString: JSON.stringify(body) });
  }
  const r = await fetch(BOOKS + path + "?" + q.toString(), init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.code !== undefined && j.code !== 0)) throw new Error(`Zoho ${method} ${path}: ${j.message ?? r.status}`);
  return j;
}
const rateCache: Record<string, number> = {};
async function usdRate(date: string) {
  if (rateCache[date]) return rateCache[date];
  const j = await books("GET", `/settings/currencies/${ACC.currency.usd}/exchangerates`, undefined, { from_date: date });
  const list = (j.exchange_rates ?? []).filter((x: any) => x.effective_date <= date).sort((a: any, b: any) => a.effective_date < b.effective_date ? 1 : -1);
  const rate = Number(list[0]?.rate ?? j.exchange_rates?.[0]?.rate);
  if (!rate) throw new Error("No Zoho USD rate for " + date);
  return (rateCache[date] = rate);
}
async function paymentByCharge(chargeId: string) {
  const j = await books("GET", "/customerpayments", undefined, { reference_number: chargeId });
  return (j.customerpayments ?? []).filter((p: any) => p.reference_number === chargeId);
}

// ---------- payout analysis ----------
async function analyse(payout: any) {
  const txns = await stripeAll(`balance_transactions?payout=${payout.id}`);
  const cur = payout.currency as string;
  let gross = 0, fees = 0, refunds = 0, other = 0; const charges: string[] = []; const odd: string[] = [];
  for (const t of txns) {
    if (t.type === "payout") continue;
    if (t.type === "charge" || t.type === "payment") { gross += t.amount; fees += t.fee; charges.push(t.source); }
    else if (t.type === "stripe_fee" || t.type === "tax" || t.reporting_category === "fee") { fees += -t.net; }
    else if (t.type === "refund" || t.type === "payment_refund") { refunds += -t.net; odd.push(`refund ${(-t.net / 100).toFixed(2)} (${t.source})`); }
    else { other += -t.net; odd.push(`${t.type} ${(-t.net / 100).toFixed(2)} (${t.source ?? t.id})`); }
  }
  const dest = BANK_BY_DEST[payout.destination as string];
  if (!dest) odd.push(`paid to a bank account this job does not know (${payout.destination}); add it to BANK_BY_DEST`);
  const p = { id: payout.id, currency: cur, bank: dest?.[0] ?? "", bankName: dest?.[1] ?? "unknown bank", amount: payout.amount / 100, arrival: new Date(payout.arrival_date * 1000).toISOString().slice(0, 10), // Stripe arrival dates are UTC calendar days
     created: day(payout.created),
    status: payout.status, gross: gross / 100, fees: r2(fees / 100), refunds: refunds / 100, other: other / 100, charges, odd };
  const check = r2(p.gross - p.fees - p.refunds - p.other);
  if (Math.abs(check - p.amount) > 0.005) odd.push(`totals do not add up: ${check} vs payout ${p.amount}`);
  return p;
}

async function plan(payout: any) {
  const p = await analyse(payout);
  const missing: string[] = [], wrongAcct: string[] = [];
  for (const ch of p.charges) {
    const pays = await paymentByCharge(ch);
    if (!pays.length) missing.push(ch);
    else if (!pays.some((x: any) => x.account_id === ACC.clearing[p.currency])) wrongAcct.push(`${ch} (${pays[0].account_name})`);
  }
  const hold = [...p.odd, ...missing.map((c) => "no Zoho payment for " + c), ...wrongAcct.map((c) => "Zoho payment not in the clearing account: " + c)];
  return { ...p, hold };
}

// ---------- posting ----------
async function post(p: any, log: string[]) {
  const { data: rec } = await sb.from("payout_postings").select("*").eq("payout_id", p.id).maybeSingle();
  const row: any = rec ?? { payout_id: p.id, currency: p.currency, arrival_date: p.arrival, payout_amount: p.amount };
  Object.assign(row, { charges_gross: p.gross, fees_total: p.fees, refunds_total: p.refunds, other_total: p.other, charge_ids: p.charges, updated_at: new Date().toISOString() });
  if (row.status === "matched") return row;
  if (p.hold.length) {
    row.status = "held"; row.hold_reason = p.hold.join("; ");
    await sb.from("payout_postings").upsert(row); log.push(`${p.id} held: ${row.hold_reason}`); return row;
  }
  row.hold_reason = null;
  const usd = p.currency === "usd";
  const rate = usd ? await usdRate(p.arrival) : 1;
  const extra = usd ? { currency_id: ACC.currency.usd, exchange_rate: rate } : {};
  if (!row.zoho_expense_id && p.fees > 0) {
    const e = await books("POST", "/expenses", { account_id: ACC.fees, paid_through_account_id: ACC.clearing[p.currency], date: p.arrival,
      amount: p.fees, reference_number: p.id, description: `Stripe fees for payout ${p.id} (${p.charges.length} payments + Stripe billing fees)`, ...extra });
    row.zoho_expense_id = e.expense?.expense_id; log.push(`${p.id} fee expense ${p.fees} ${p.currency}`);
    await sb.from("payout_postings").upsert(row);
  }
  if (!row.zoho_transfer_id) {
    const t = await books("POST", "/banktransactions", { transaction_type: "transfer_fund", from_account_id: ACC.clearing[p.currency], to_account_id: p.bank,
      amount: p.amount, date: p.arrival, reference_number: p.id, description: `Stripe payout ${p.id}`, ...extra });
    row.zoho_transfer_id = t.banktransaction?.transaction_id ?? t.bank_transaction?.transaction_id;
    row.status = "posted"; row.posted_at = new Date().toISOString(); log.push(`${p.id} transfer ${p.amount} ${p.currency}`);
    await sb.from("payout_postings").upsert(row);
  }
  // match the bank feed line
  const feed = await books("GET", "/banktransactions", undefined, { account_id: p.bank, filter_by: "Status.Uncategorized", per_page: "200" });
  const lo = new Date(p.arrival + "T12:00:00Z"); lo.setUTCDate(lo.getUTCDate() - 2);
  const hi = new Date(p.arrival + "T12:00:00Z"); hi.setUTCDate(hi.getUTCDate() + 7);
  const cands = (feed.banktransactions ?? []).filter((s: any) => s.debit_or_credit === "debit" && Math.abs(Number(s.amount) - p.amount) < 0.005
    && s.date >= lo.toISOString().slice(0, 10) && s.date <= hi.toISOString().slice(0, 10));
  if (cands.length === 1 && row.zoho_transfer_id) {
    await books("POST", `/banktransactions/uncategorized/${cands[0].transaction_id}/match`,
      { transactions_to_be_matched: [{ transaction_id: row.zoho_transfer_id, transaction_type: "transfer_fund" }] }, { account_id: p.bank });
    row.status = "matched"; row.zoho_statement_id = cands[0].transaction_id; row.matched_at = new Date().toISOString();
    log.push(`${p.id} matched to bank line ${cands[0].transaction_id}`);
    await sb.from("payout_postings").upsert(row);
  } else if (cands.length > 1) log.push(`${p.id}: ${cands.length} bank lines with the same amount, not matched automatically`);
  else log.push(`${p.id}: bank line not on the feed yet`);
  return row;
}

// ---------- checks ----------
type Flight = { currency: string; amount: number; fees: number; refunds: number; other: number };
async function checks(rows: Row[], paidOut: Set<string>, inflight: Flight[]) {
  // payouts held or unmatched after 5 days
  const { data: open } = await sb.from("payout_postings").select("*").neq("status", "matched");
  for (const o of open ?? []) {
    if (o.status === "held") rows.push({ section: "Books", item: `Stripe payout ${o.payout_id} (${o.payout_amount} ${o.currency.toUpperCase()})`, problem: "Not booked: " + o.hold_reason });
    else if (o.arrival_date && (Date.now() - Date.parse(o.arrival_date + "T12:00:00-05:00")) > 5 * 864e5)
      rows.push({ section: "Books", item: `Stripe payout ${o.payout_id} (${o.payout_amount} ${o.currency.toUpperCase()})`, problem: `Booked but not matched to the bank deposit (RBC or Wise) ${Math.floor((Date.now() - Date.parse(o.arrival_date)) / 864e5)} days after arrival.` });
  }
  // charges of the last 7 days: Zoho payment present, same currency, same customer email
  const since = Math.max(CUTOVER, Math.floor(Date.now() / 1000) - 7 * 86400);
  const charges = (await stripeAll(`charges?created[gte]=${since}`)).filter((c: any) => c.paid && c.status === "succeeded");
  const contactCache: Record<string, any> = {};
  for (const c of charges) {
    const pays = await paymentByCharge(c.id);
    const label = `Stripe charge ${c.id} (${(c.amount / 100).toFixed(2)} ${c.currency.toUpperCase()}, ${c.billing_details?.name ?? c.receipt_email ?? ""})`;
    if (!pays.length) {
      if (Date.now() / 1000 - c.created > 86400) rows.push({ section: "Books", item: label, problem: "No Zoho payment with this charge id after 1 day." });
      continue;
    }
    const pay = pays[0];
    let stripeEmail = (c.billing_details?.email || c.receipt_email || "").toLowerCase();
    if (!stripeEmail && c.customer) { try { stripeEmail = String((await stripe("customers/" + c.customer)).email ?? "").toLowerCase(); } catch (_) { /* ignore */ } }
    const otherCur = c.currency === "usd" ? "cad" : "usd";
    if (pay.account_id === ACC.clearing[otherCur] || (c.currency === "cad" && Math.abs(Number(pay.bcy_amount) - Number(pay.amount)) > 0.005))
      rows.push({ section: "Books", item: label, problem: `Recorded in Zoho in the wrong currency (${pay.customer_name}, ${pay.account_name}).` });
    else if (pay.account_id !== ACC.clearing[c.currency])
      rows.push({ section: "Books", item: label, problem: `Recorded in Zoho in ${pay.account_name}, not in the clearing account.` });
    if (stripeEmail) {
      const ct = contactCache[pay.customer_id] ??= (await books("GET", "/contacts/" + pay.customer_id)).contact;
      const emails = [ct?.email, ...(ct?.contact_persons ?? []).map((x: any) => x.email)].filter(Boolean).map((x: string) => x.toLowerCase());
      if (emails.length && !emails.includes(stripeEmail)) rows.push({ section: "Books", item: label, problem: `Recorded in Zoho for ${pay.customer_name} (${emails[0]}), but the Stripe payer is ${stripeEmail}.` });
    }
  }
  // clearing balance vs Stripe. Zoho clearing holds GROSS amounts until a payout is booked, so compare it with
  // the gross of every Stripe charge not yet swept into a payout, plus payouts Stripe has sent but Zoho has not booked.
  const ba = await books("GET", "/bankaccounts");
  const recent = await stripe("payouts?limit=20");
  for (const cur of ["cad", "usd"]) {
    const z = Number((ba.bankaccounts ?? []).find((b: any) => b.account_id === ACC.clearing[cur])?.balance ?? 0) - (cur === "cad" ? CLEARING_CAD_RESIDUAL : 0);
    const lastPo = Math.max(0, ...(recent.data ?? []).filter((x: any) => x.currency === cur && x.status !== "failed" && x.status !== "canceled").map((x: any) => x.created));
    const txns = lastPo ? await stripeAll(`balance_transactions?currency=${cur}&created[gte]=${lastPo - 14 * 86400}`) : [];
    const unswept = txns.filter((t: any) => t.type !== "payout" && t.available_on > lastPo && !paidOut.has(t.source)); // a payout can carry funds that only become available on its arrival day
    const gross = unswept.filter((t: any) => t.type === "charge" || t.type === "payment").reduce((a: number, t: any) => a + t.amount, 0) / 100;
    const otherLines = unswept.filter((t: any) => !["charge", "payment", "stripe_fee", "tax", "fee"].includes(t.type));
    const notBooked = (inflight ?? []).filter((x) => x.currency === cur);
    const inFlight = r2(notBooked.reduce((a, x) => a + x.amount + x.fees + x.refunds + x.other, 0));
    const diff = r2(z - gross - inFlight);
    if (Math.abs(diff) > 0.01) rows.push({ section: "Books", item: `Stripe Clearing ${cur.toUpperCase()}`, problem: `Zoho ${r2(z).toFixed(2)} vs Stripe ${r2(gross).toFixed(2)} in charges not yet paid out${inFlight ? ` + ${inFlight.toFixed(2)} in payouts not yet booked` : ""}: difference ${diff.toFixed(2)}.` });
    for (const t of otherLines) rows.push({ section: "Books", item: `Stripe ${t.type} ${(t.amount / 100).toFixed(2)} ${cur.toUpperCase()} (${t.source ?? t.id})`, problem: "Not a charge or fee. Check whether Zoho needs a refund or adjustment." });
  }
}

// ---------- other feed lines (Dec 25, 2026, agreed with Christian) ----------
// Bank rules in Zoho categorize the regular vendors on import. This step: (1) matches a line to a transfer or card
// payment already recorded on the other side when there is exactly one with the same amount (Visa payment from RBC,
// moves between RBC and Wise); (2) lists every line still uncategorized after 2 days, with the account used before.
const FEED_ACCOUNTS: [string, string][] = [["66863000000043081", "Visa"], ["66863000000014638", "RBC CAD"], ["66863000000036187", "RBC USD"], ["66863000001063297", "Wise USD"]];
async function feedWork(rows: Row[], log: string[], dry: boolean) {
  const today = Date.parse(new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }) + "T12:00:00Z");
  for (const [acct, label] of FEED_ACCOUNTS) {
    const list = (await books("GET", "/banktransactions", undefined, { account_id: acct, filter_by: "Status.Uncategorized", per_page: "200" })).banktransactions ?? [];
    for (const t of list) {
      const amt = Number(t.amount);
      const desc = String(t.description || t.payee || "").trim();
      let matched = false;
      try {
        const m = await books("GET", `/banktransactions/uncategorized/${t.transaction_id}/match`);
        const cands = (m.matching_transactions ?? []).filter((c: any) =>
          ["transfer_fund", "card_payment"].includes(c.transaction_type) && Math.abs(Number(c.amount) - amt) < 0.005 &&
          !String(c.reference_number ?? "").startsWith("po_"));   // payout transfers are matched by the payout step
        if (cands.length === 1) {
          const c = cands[0];
          if (dry) log.push(`${label} ${t.date} ${amt} "${desc}": would match ${c.transaction_type} ${c.transaction_id}`);
          else {
            await books("POST", `/banktransactions/uncategorized/${t.transaction_id}/match`, { transactions_to_be_matched: [{ transaction_id: c.transaction_id, transaction_type: c.transaction_type }] }, { account_id: acct });
            log.push(`${label} ${t.date} ${amt} "${desc}": matched ${c.transaction_type} ${c.transaction_id}`);
          }
          matched = true;
        }
      } catch (e) { log.push(`${label} ${t.date} ${amt}: match lookup failed: ${String((e as Error)?.message ?? e)}`); }
      if (matched) continue;
      const age = Math.floor((today - Date.parse(t.date + "T12:00:00Z")) / 864e5);
      if (age < 2) continue;
      // payout deposits waiting for the payout step are reported there, not here
      if (label.startsWith("RBC") && t.debit_or_credit === "debit" && /stripe|misc payment|deposit/i.test(desc)) continue;
      if (label === "Wise USD" && t.debit_or_credit === "debit" && /stripe/i.test(desc)) continue;
      let hint = "";
      const word = (desc.toLowerCase().match(/[a-z]{4,}/) ?? [""])[0];
      if (word) {
        try {
          const ex = (await books("GET", "/expenses", undefined, { description_contains: word, per_page: "20" })).expenses ?? [];
          const counts: Record<string, number> = {};
          for (const x of ex) counts[x.account_name] = (counts[x.account_name] ?? 0) + 1;
          const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
          if (best) hint = ` Recorded before as ${best[0]} (${best[1]} time${best[1] > 1 ? "s" : ""}).`;
        } catch (_) { /* no hint */ }
      }
      const sign = t.debit_or_credit === "debit" ? "in" : "out";
      rows.push({ section: "Books", item: `${label} ${t.date}: ${amt.toFixed(2)} ${sign}, ${desc || "(no description)"}`, problem: `Not categorized after ${age} days (no rule, no single match).${hint || " New vendor: categorize it in Zoho."}` });
    }
  }
}

// ---------- main ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b: any = {};
  try { b = await req.json(); } catch (_) { /* empty */ }

  if (b.action === "connect") {
    const { data: ok } = await sb.rpc("generator_key_ok", { p_key: b.key ?? "" });
    if (ok !== true) return json({ error: "not authorised" }, 401);
    const code = String(b.code ?? "").trim();
    if (!code) return json({ error: "no code" }, 400);
    const r = await fetch(ACCOUNTS + "/oauth/v2/token", { method: "POST",
      body: new URLSearchParams({ grant_type: "authorization_code", client_id: await clientId(), client_secret: await clientSecret(), code }) });
    const j = await r.json();
    if (!j.refresh_token) return json({ error: "Zoho refused the code: " + (j.error ?? r.status) }, 400);
    const { error } = await sb.rpc("zoho_books_store", { p_refresh: j.refresh_token });
    if (error) return json({ error: error.message }, 500);
    return json({ connected: true, scope: j.scope ?? null });
  }

  const secretHdr = req.headers.get("x-engine-secret");
  const ok = !!secretHdr && secretHdr === (await sb.from("pr_settings").select("engine_secret").eq("id", 1).single()).data?.engine_secret;
  if (!ok) return json({ error: "unauthorized" }, 401);

  try {
    // read-only Zoho lookup for maintenance (bank feed text, rules): GET only, banking paths only
    if (b.action === "zoho_get") {
      const path = String(b.path ?? "");
      if (!/^\/(bankaccounts|banktransactions|bankstatements|chartofaccounts|settings\/taxes)(\/|$)/.test(path)) return json({ error: "path not allowed" }, 400);
      return json(await books("GET", path, undefined, Object.fromEntries(Object.entries(b.query ?? {}).map(([k, v]) => [k, String(v)]))));
    }
    // bank rules maintenance: create (POST) or update (PUT) one rule; agreed with Christian Dec 25, 2026
    if (b.action === "zoho_rule") {
      const items: any[] = Array.isArray(b.items) ? b.items : [b];
      const out: any[] = [];
      for (const it of items) {   // one after the other, one Zoho token for the whole batch
        const m = it.method === "PUT" ? "PUT" : "POST";
        try {
          if (m === "PUT" && !/^\d+$/.test(String(it.rule_id ?? ""))) throw new Error("rule_id required");
          const r = await books(m, m === "PUT" ? "/bankaccounts/rules/" + it.rule_id : "/bankaccounts/rules", it.body);
          out.push({ name: it.body?.rule_name, ok: true, rule_id: r.rule?.rule_id ?? it.rule_id });
        } catch (e) { out.push({ name: it.body?.rule_name, ok: false, error: String((e as Error)?.message ?? e) }); }
      }
      return json({ results: out });
    }
    // categorize or match one uncategorized feed line (Claude's Monday categorization, agreed Dec 25, 2026)
    if (b.action === "zoho_feed_post") {
      const path = String(b.path ?? "");
      // also: undo a wrong categorization (uncategorize) and exclude a duplicate feed line (agreed with Christian Dec 30, 2026)
      if (!/^\/banktransactions\/(uncategorized\/\d+\/(categorize(\/[a-z_]+)?|match|exclude)|\d+\/uncategorize)$/.test(path)) return json({ error: "path not allowed" }, 400);
      return json(await books("POST", path, b.body, Object.fromEntries(Object.entries(b.query ?? {}).map(([k, v]) => [k, String(v)]))));
    }
    // one correcting journal in the open year (agreed with Christian Jan 2, 2027: Visa 249.42 duplicate).
    // Never before 2026-07-01 (filed year). Same reference_number twice -> returns the existing journal, posts nothing.
    if (b.action === "zoho_journal") {
      if (b.read) return json(await books("GET", "/journals/" + String(b.read).replace(/\D/g, "")));
      const j = b.body ?? {};
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(j.journal_date ?? "")) || j.journal_date < "2026-07-01") return json({ error: "journal_date must be 2026-07-01 or later" }, 400);
      if (!String(j.reference_number ?? "").trim()) return json({ error: "reference_number required" }, 400);
      const found = (await books("GET", "/journals", undefined, { reference_number: j.reference_number })).journals ?? [];
      const same = found.filter((x: any) => x.reference_number === j.reference_number);
      if (same.length) return json({ existing: true, journals: same });
      return json(await books("POST", "/journals", j));
    }
    if (b.action === "plan") {
      const payout = await stripe("payouts/" + b.payout);
      return json(await plan(payout));
    }
    const dry = !!b.dry;
    const log: string[] = []; const rows: Row[] = [];
    // Only recent payouts (last 21 days) plus any older one not yet matched: finished payouts are not re-read every day.
    const since = Math.max(CUTOVER, Math.floor(Date.now() / 1000) - 21 * 86400);
    const { data: done } = await sb.from("payout_postings").select("payout_id,status,charge_ids");
    const matched = new Map((done ?? []).filter((r: any) => r.status === "matched").map((r: any) => [r.payout_id, r.charge_ids ?? []]));
    const recentPo = (await stripeAll(`payouts?created[gte]=${since}`)).filter((x: any) => ["in_transit", "paid"].includes(x.status));
    const olderOpen = (done ?? []).filter((r: any) => r.status !== "matched" && !recentPo.some((x: any) => x.id === r.payout_id));
    const payouts = [...recentPo];
    for (const r of olderOpen) {
      try { payouts.push(await stripe("payouts/" + r.payout_id)); }
      catch (e) { rows.push({ section: "Books", item: `Stripe payout ${r.payout_id}`, problem: "Could not be read from Stripe: " + String((e as Error)?.message ?? e) }); }
    }
    const paidOut = new Set<string>();
    const inflight: Flight[] = [];
    for (const po of payouts) {
      try {
        if (matched.has(po.id)) { (matched.get(po.id) as string[]).forEach((c) => paidOut.add(c)); continue; }
        const p = await plan(po);
        p.charges.forEach((c: string) => paidOut.add(c));
        const f = { currency: p.currency, amount: p.amount, fees: p.fees, refunds: p.refunds, other: p.other };
        if (dry) { inflight.push(f); log.push(`${p.id} ${p.amount} ${p.currency}: fees ${p.fees}, ${p.charges.length} charges${p.hold.length ? ", HOLD: " + p.hold.join("; ") : ""}`); continue; }
        const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
        if (p.arrival > today) { inflight.push(f); log.push(`${p.id} ${p.amount} ${p.currency}: waits for its arrival day ${p.arrival}`); continue; }
        await post(p, log);
        const { data: st } = await sb.from("payout_postings").select("status").eq("payout_id", p.id).maybeSingle();
        if (!st || !["posted", "matched"].includes(st.status)) inflight.push(f);
      } catch (e) {
        rows.push({ section: "Books", item: `Stripe payout ${po.id}`, problem: "Could not be processed: " + String((e as Error)?.message ?? e) });
      }
    }
    try { await feedWork(rows, log, dry); } catch (e) { rows.push({ section: "Books", item: "Bank feed lines", problem: "Could not run: " + String((e as Error)?.message ?? e) }); }
    try { await checks(rows, paidOut, inflight); } catch (e) { rows.push({ section: "Books", item: "Payout recorder checks", problem: "Could not run: " + String((e as Error)?.message ?? e) }); }
    await sb.from("payout_recorder_runs").insert({ dry_run: dry, count: rows.length, rows, log });
    return json({ dry, count: rows.length, rows, log });
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (!b.action || b.action === "run") await sb.from("payout_recorder_runs").insert({ dry_run: !!b.dry, count: 1, rows: [{ section: "Books", item: "Payout recorder", problem: "Run failed: " + msg }], log: [] });
    return json({ error: msg }, 500);
  }
});
