// stripe-ledger: copies the money actually received in Stripe (succeeded charges, and refunds as negatives)
// into public.stripe_ledger, so the Deals board's "Collected" reads real Stripe money with real dates.
// Read only on the Stripe side: it never creates, changes or charges anything.
//
// POST {"action":"sync", secret, full?}   full=true reads the whole Stripe history; otherwise the last 3 days
//                                         before the previous sync (pg_cron every 30 minutes, stripe_ledger_kick()).
// secret = pr_settings.engine_secret. Stripe key: STRIPE_SECRET_KEY.
// Dec 6, 2026 (Deals is the money source of truth): each charge and refund also carries its Stripe fee and net (from its
// balance transaction, needs Balance read on the key), and lost disputes come in as negatives (needs Disputes read).
// When the key lacks one of those permissions, the sync still runs and last_result says what is missing.
// Jan 1, 2027: charges also carry payment_intent, invoice_id and metadata, so each payment can be matched to its deal row.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

async function listAll(path: string, base: Record<string, string>, extra: string[][]) {
  const out: any[] = [];
  let after: string | null = null;
  for (let page = 0; page < 200; page++) {
    const q = new URLSearchParams(base);
    extra.forEach(([k, v]) => q.append(k, v));
    if (after) q.set("starting_after", after);
    const r = await stripeGetRaw(path + "?" + q.toString());
    out.push(...r.data);
    if (!r.has_more || !r.data.length) break;
    after = r.data[r.data.length - 1].id;
  }
  return out;
}

async function stripeGetRaw(pathWithQuery: string) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const r = await fetch("https://api.stripe.com/v1/" + pathWithQuery, { headers: { Authorization: "Bearer " + key, "Stripe-Version": "2024-06-20" } });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message ?? ("Stripe " + r.status));
  return j;
}

const major = (n: number) => Math.round(n) / 100;
const iso = (sec: number) => new Date(sec * 1000).toISOString();

async function sync(full: boolean) {
  const { data: st } = await sb.from("stripe_ledger_state").select("last_sync").eq("id", 1).single();
  const since = !full && st?.last_sync ? Math.floor(new Date(st.last_sync).getTime() / 1000) - 3 * 86400 : null;
  const base: Record<string, string> = { limit: "100" };
  if (since) base["created[gte]"] = String(since);

  const missing: string[] = [];
  let charges: any[];
  try { charges = await listAll("charges", base, [["expand[]", "data.customer"], ["expand[]", "data.balance_transaction"]]); }
  catch (e) {
    if (!/permission|balance/i.test(String((e as Error).message))) throw e;
    missing.push("Balance read (fees)");
    charges = await listAll("charges", base, [["expand[]", "data.customer"]]);
  }
  const bt = (x: any) => (x && typeof x === "object" ? x : null);
  const rows: any[] = [];
  for (const c of charges) {
    if (c.status !== "succeeded" || !c.paid || !c.livemode) continue;
    const cust = c.customer && typeof c.customer === "object" ? c.customer : null;
    rows.push({
      id: c.id, kind: "charge", occurred_at: iso(c.created), amount: major(c.amount), currency: String(c.currency).toUpperCase(),
      customer_id: cust?.id ?? (typeof c.customer === "string" ? c.customer : null),
      email: (cust?.email ?? c.billing_details?.email ?? c.receipt_email ?? null)?.toLowerCase() ?? null,
      name: cust?.name ?? c.billing_details?.name ?? null, description: c.description ?? null, charge_id: c.id,
      // Jan 1, 2027: links to match each payment to its deal payment row (charger direct = payment intent, invoice path = invoice)
      payment_intent: typeof c.payment_intent === "string" ? c.payment_intent : (c.payment_intent?.id ?? null),
      invoice_id: typeof c.invoice === "string" ? c.invoice : (c.invoice?.id ?? null),
      metadata: c.metadata && Object.keys(c.metadata).length ? c.metadata : null,
      // fee and net in the currency the money was settled in (CAD or USD for this account)
      fee: bt(c.balance_transaction) ? major(c.balance_transaction.fee) : null, net: bt(c.balance_transaction) ? major(c.balance_transaction.net) : null,
      settle_currency: bt(c.balance_transaction) ? String(c.balance_transaction.currency).toUpperCase() : null,
      synced_at: new Date().toISOString(),
    });
  }

  let refunds: any[];
  try { refunds = await listAll("refunds", base, [["expand[]", "data.charge"], ["expand[]", "data.balance_transaction"]]); }
  catch (e) {
    if (!/permission|balance/i.test(String((e as Error).message))) throw e;
    refunds = await listAll("refunds", base, [["expand[]", "data.charge"]]);
  }
  for (const f of refunds) {
    if (f.status !== "succeeded") continue;
    const ch = f.charge && typeof f.charge === "object" ? f.charge : null;
    if (ch && !ch.livemode) continue;
    rows.push({
      id: f.id, kind: "refund", occurred_at: iso(f.created), amount: -major(f.amount), currency: String(f.currency).toUpperCase(),
      customer_id: typeof ch?.customer === "string" ? ch.customer : (ch?.customer?.id ?? null),
      email: (ch?.billing_details?.email ?? ch?.receipt_email ?? null)?.toLowerCase() ?? null,
      name: ch?.billing_details?.name ?? null, description: "Refund" + (ch?.description ? ": " + ch.description : ""),
      charge_id: ch?.id ?? (typeof f.charge === "string" ? f.charge : null),
      fee: bt(f.balance_transaction) ? major(f.balance_transaction.fee) : null, net: bt(f.balance_transaction) ? major(f.balance_transaction.net) : null,
      settle_currency: bt(f.balance_transaction) ? String(f.balance_transaction.currency).toUpperCase() : null,
      synced_at: new Date().toISOString(),
    });
  }

  // lost disputes: the money (and the dispute fee) leaves the account
  let disputes: any[] = [];
  try { disputes = await listAll("disputes", base, [["expand[]", "data.charge"]]); }
  catch (e) { if (!/permission/i.test(String((e as Error).message))) throw e; missing.push("Disputes read"); }
  for (const d of disputes) {
    if (d.status !== "lost" || !d.livemode) continue;
    const ch = d.charge && typeof d.charge === "object" ? d.charge : null;
    rows.push({
      id: d.id, kind: "dispute", occurred_at: iso(d.created), amount: -major(d.amount), currency: String(d.currency).toUpperCase(),
      customer_id: typeof ch?.customer === "string" ? ch.customer : (ch?.customer?.id ?? null),
      email: (ch?.billing_details?.email ?? ch?.receipt_email ?? null)?.toLowerCase() ?? null,
      name: ch?.billing_details?.name ?? null, description: "Lost dispute" + (ch?.description ? ": " + ch.description : ""),
      charge_id: ch?.id ?? (typeof d.charge === "string" ? d.charge : null), fee: null, net: null, settle_currency: null,
      synced_at: new Date().toISOString(),
    });
  }

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await sb.from("stripe_ledger").upsert(rows.slice(i, i + 500), { onConflict: "id" });
    if (error) throw new Error(error.message);
  }
  const result = { full, charges: charges.length, refunds: refunds.length, disputes: disputes.length, stored: rows.length, ...(missing.length ? { missing_permissions: missing } : {}) };
  await sb.from("stripe_ledger_state").update({ last_sync: new Date().toISOString(), last_result: result }).eq("id", 1);
  return result;
}

Deno.serve(async (req) => {
  try {
    const b = await req.json().catch(() => ({}));
    const { data: ps } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
    if (!b.secret || b.secret !== ps?.engine_secret) return json({ error: "unauthorized" }, 401);
    if (b.action === "sync") return json(await sync(!!b.full));
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    await sb.from("stripe_ledger_state").update({ last_result: { error: String((e as Error).message ?? e) } }).eq("id", 1);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
