// quick-charge: one-off payment links for Christian (any amount), paid on Stripe Checkout with the card saved.
//
// POST {"action":"create", key, email, name, amount, currency, product, lang}
//      -> {url, id, expires_at}. key = pr_settings.quick_key (only Christian's page knows it).
// POST {"action":"list", key}  -> the 30 most recent quick charges (for the page's history).
// POST {"action":"cancel", key, id} -> expires an open link.
// POST (Stripe webhook, header stripe-signature) checkout.session.completed / .expired
//      -> marks the row paid (card saved as the customer's default) or expired, and emails Christian.
//      A completed save-card session (setup mode) updates the client's card on file at once and alerts Christian.
//
// Secret: STRIPE_SECRET_KEY (restricted key "Ascend billing engine"). Webhook events are not trusted as sent:
// the event is re-read from Stripe by its id with our own key, so no webhook signing secret is needed.
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Product codes shown on the page, with the line the client sees on the Stripe page
export const PRODUCTS: Record<string, { EN: string; FR: string }> = {
  CMRP:        { EN: "CMRP Preparation Program", FR: "Programme de préparation CMRP" },
  CMRP_SP:     { EN: "CMRP Self-Paced Preparation", FR: "Préparation CMRP en autonomie" },
  CAMA:        { EN: "CAMA Preparation Program", FR: "Programme de préparation CAMA" },
  PMP:         { EN: "PMP Preparation Program", FR: "Programme de préparation PMP" },
  PS:          { EN: "Planning & Scheduling with CMMS", FR: "Planification et ordonnancement avec GMAO" },
  B_CMRP_PMP:  { EN: "2 Certs Bundle | CMRP + PMP", FR: "Forfait 2 certifications | CMRP + PMP" },
  B_CMRP_CAMA: { EN: "2 Certs Bundle | CMRP + CAMA", FR: "Forfait 2 certifications | CMRP + CAMA" },
  B_CAMA_PMP:  { EN: "2 Certs Bundle | CAMA + PMP", FR: "Forfait 2 certifications | CAMA + PMP" },
  B3:          { EN: "3 Certs Bundle | CMRP + CAMA + PMP", FR: "Forfait 3 certifications | CMRP + CAMA + PMP" },
  DFY:         { EN: "Resume & LinkedIn Repositioning", FR: "Repositionnement CV et LinkedIn" },
  OTHER:       { EN: "Ascend Leadership Group", FR: "Ascend Leadership Group" },
};

async function stripe(path: string, params?: Record<string, string>, method = params ? "POST" : "GET") {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const url = "https://api.stripe.com/v1/" + path + (method === "GET" && params ? "?" + body : "");
  const r = await fetch(url, {
    method,
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" },
    body: method === "GET" ? undefined : body,
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Stripe: " + (j?.error?.message ?? r.status));
  return j;
}

async function checkKey(key: unknown) {
  const { data } = await sb.from("pr_settings").select("quick_key").eq("id", 1).single();
  return typeof key === "string" && !!data?.quick_key && key === data.quick_key;
}

// Find the Stripe customer by exact email (the newest one), or create it
async function customerFor(email: string, name: string, lang: string) {
  const found = await stripe("customers?" + new URLSearchParams({ email, limit: "1" }).toString());
  if (found.data?.length) {
    const c = found.data[0];
    if (name && !c.name) await stripe("customers/" + c.id, { name });
    return c.id as string;
  }
  const c = await stripe("customers", { email, name, "preferred_locales[0]": lang === "FR" ? "fr-CA" : "en" });
  return c.id as string;
}

async function create(b: any) {
  const email = String(b.email ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim().replace(/\s+/g, " ");
  const amount = Math.round(Number(b.amount) * 100) / 100;
  const currency = String(b.currency ?? "").toUpperCase();
  const lang = String(b.lang ?? "EN").toUpperCase() === "FR" ? "FR" : "EN";
  const product = PRODUCTS[String(b.product ?? "")] ? String(b.product) : "OTHER";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter a valid email." }, 400);
  if (!name) return json({ error: "Enter the client's name." }, 400);
  if (!(amount >= 1 && amount <= 25000)) return json({ error: "Amount must be between 1 and 25 000." }, 400);
  if (!["CAD", "USD"].includes(currency)) return json({ error: "Currency must be CAD or USD." }, 400);

  const customer = await customerFor(email, name, lang);
  const { data: row, error } = await sb.from("quick_charges")
    .insert({ email, name, amount, currency, product, lang, stripe_customer: customer }).select("id").single();
  if (error) throw new Error(error.message);

  const expires = Math.floor(Date.now() / 1000) + 24 * 3600 - 60;
  const label = PRODUCTS[product][lang as "EN" | "FR"];
  const s = await stripe("checkout/sessions", {
    mode: "payment",
    customer,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(Math.round(amount * 100)),
    "line_items[0][price_data][product_data][name]": label,
    "payment_method_types[0]": "card",
    "payment_intent_data[setup_future_usage]": "off_session",
    "payment_intent_data[description]": label + " | " + name,
    "payment_intent_data[metadata][quick_id]": row.id,
    "payment_intent_data[metadata][source]": "quick_charge",
    "metadata[quick_id]": row.id,
    "metadata[source]": "quick_charge",
    locale: lang === "FR" ? "fr-CA" : "en",
    expires_at: String(expires),
    success_url: "https://ascendleadershipgroup.ca/payment-received/?lang=" + lang.toLowerCase(),
  });
  await sb.from("quick_charges").update({ session_id: s.id, url: s.url, expires_at: new Date(s.expires_at * 1000).toISOString() }).eq("id", row.id);
  return json({ id: row.id, url: s.url, expires_at: new Date(s.expires_at * 1000).toISOString() });
}

// ---- Stripe webhook ----
const money = (n: number, cur: string) => n.toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0 }) + " $ " + cur;

async function onCompleted(s: any) {
  const id = s.metadata?.quick_id;
  if (!id || s.payment_status !== "paid") return;
  const { data: row } = await sb.from("quick_charges").select("*").eq("id", id).single();
  if (!row || row.status === "paid") return;
  const pi = await stripe("payment_intents/" + s.payment_intent + "?expand[]=payment_method");
  const pm = pi.payment_method;
  // the saved card becomes the customer's default, so later charges and invoices use it
  if (pm?.id && s.customer) await stripe("customers/" + s.customer, { "invoice_settings[default_payment_method]": pm.id });
  await sb.from("quick_charges").update({
    status: "paid", paid_at: new Date().toISOString(), payment_intent: pi.id, payment_method: pm?.id ?? null,
    card_brand: pm?.card?.brand ?? null, card_last4: pm?.card?.last4 ?? null,
  }).eq("id", id);
  // Pay link of a scheduled payment row (save-card?r=...): the row is paid, the card becomes the client's card on file.
  const rowId = /^row:([0-9a-f-]{36})$/.exec(row.note ?? "")?.[1];
  if (rowId) {
    const { data: inst } = await sb.from("p3b_installments").select("id, engagement_id, client_id, payment_status").eq("id", rowId).single();
    if (inst && inst.payment_status !== "Paid") {
      await sb.from("p3b_installments").update({ payment_status: "Paid", paid_at: new Date().toISOString(), quick_charge_id: id,
        last_error: null, next_attempt_on: null }).eq("id", rowId);
      await sb.from("quick_charges").update({ engagement_id: inst.engagement_id }).eq("id", id);
      if (s.customer) await sb.from("p3b_clients").update({ stripe_customer_id: s.customer }).eq("id", inst.client_id).is("stripe_customer_id", null);
      if (pm?.card) await sb.from("p3b_engagements").update({ card_brand: pm.card.brand, card_last4: pm.card.last4 }).eq("id", inst.engagement_id);
      const { data: ps } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
      await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/billing-charger", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "after_paid", secret: ps?.engine_secret, row_id: rowId }) });
    }
    return;
  }
  // Client confirmation with the Stripe receipt (Dec 7, 2026), same wording as the billing payment confirmation
  try {
    const fr = row.lang === "FR", n = Number(row.amount), cur = String(row.currency ?? "CAD").toUpperCase();
    const amt = fr ? n.toLocaleString("fr-CA", { minimumFractionDigits: n % 1 ? 2 : 0 }) + " $" + (cur === "USD" ? " US" : "")
                   : "$" + n.toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0 }) + " " + cur;
    const label = row.product && row.product !== "OTHER" && PRODUCTS[row.product] ? " (" + PRODUCTS[row.product][fr ? "FR" : "EN"] + ")" : "";
    let receipt: string | null = null;
    const chId = typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id;
    if (chId) { try { receipt = (await stripe("charges/" + chId)).receipt_url ?? null; } catch (_) { /* sent without the button */ } }
    const { data: sigHtml } = await sb.rpc("email_sig_html", { p_lang: fr ? "FR" : "EN", p_cta: true });
    const first = String(row.name ?? "").trim().split(/\s+/)[0] ?? "";
    const btn = receipt ? '<p style="margin:22px 0"><a href="' + receipt + '" style="background:#245741;color:#fff;padding:12px 26px;border-radius:6px;text-decoration:none;font-weight:bold">'
      + (fr ? "Télécharger le reçu" : "Download receipt") + "</a></p>" : "";
    await sb.from("cadence_outbox").insert({
      program: "BILLING", type: "quick_charge_receipt", to_email: row.email, bcc: [], lead_email: row.email,
      subject: fr ? "Confirmation de paiement" : "Payment confirmation",
      html: '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:640px">'
        + (fr ? "<p>Bonjour " + first + ",</p><p>Nous confirmons la réception de votre paiement de <strong>" + amt + "</strong>" + label + ".</p>" + btn + "<p>Merci de votre confiance.</p><p>Cordialement,<br><br>"
              : "<p>Hi " + first + ",</p><p>We confirm that we have received your payment of <strong>" + amt + "</strong>" + label + ".</p>" + btn + "<p>Thank you for your trust.</p><p>Best regards,<br><br>")
        + (sigHtml ?? "") + "</p></div>",
      send_date: new Date().toISOString().slice(0, 10), scheduled_for: new Date().toISOString(),
    });
  } catch (e) { console.error("quick charge receipt email", e); }
  await sb.from("cadence_outbox").insert({
    program: "BILLING", type: "quick_charge_paid", to_email: "info@thecertifyhub.com", bcc: [],
    lead_email: row.email,
    subject: "Paid: " + money(Number(row.amount), row.currency) + " from " + row.name,
    html: '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#111">'
      + "<p><b>" + row.name + "</b> (" + row.email + ") paid <b>" + money(Number(row.amount), row.currency) + "</b> through Quick charge"
      + (PRODUCTS[row.product] ? " for " + PRODUCTS[row.product].EN : "") + ".</p>"
      + "<p>Card saved: " + (pm?.card ? pm.card.brand + " ending " + pm.card.last4 : "none") + ".</p>"
      + "<p>It counts toward the deposit when you enter the deal in the agreement generator.</p></div>",
    send_date: new Date().toISOString().slice(0, 10), scheduled_for: new Date().toISOString(),
  });
}

// Card saved through the client's secure link (save-card, Checkout in setup mode).
// Makes it the default card right away, copies brand / last 4 onto the client's active deals (so the next
// reminders read "your card ending X will be charged") and tells Christian. Replaces an older card too.
async function onCardSaved(s: any) {
  if (s.mode !== "setup" || s.status !== "complete" || !s.setup_intent) return;
  const si = await stripe("setup_intents/" + s.setup_intent + "?expand[]=payment_method");
  const pm = si.payment_method;
  const clientId = si.metadata?.client_id;
  if (!pm?.id || !pm.card || !/^[0-9a-f-]{36}$/i.test(clientId ?? "")) return;
  const cus = s.customer ?? si.customer;
  const { data: c } = await sb.from("p3b_clients").select("id, email, first_name, last_name, stripe_customer_id").eq("id", clientId).single();
  if (!c) return;
  if (cus) {
    const cu = await stripe("customers/" + cus);
    const cur = typeof cu.invoice_settings?.default_payment_method === "string" ? cu.invoice_settings.default_payment_method : cu.invoice_settings?.default_payment_method?.id;
    if (cur !== pm.id) await stripe("customers/" + cus, { "invoice_settings[default_payment_method]": pm.id });
    if (!c.stripe_customer_id) await sb.from("p3b_clients").update({ stripe_customer_id: cus }).eq("id", c.id);
  }
  const { data: engs } = await sb.from("p3b_engagements").select("id, card_last4, product_name")
    .eq("client_id", c.id).eq("status", "active").eq("billing_mode", "rows");
  if (!engs?.length) return;
  // Stripe can deliver the same event twice: no change, no second alert
  if (engs.every((e: any) => e.card_last4 === pm.card.last4)) return;
  const replaced = engs.find((e: any) => e.card_last4 && e.card_last4 !== pm.card.last4)?.card_last4 ?? null;
  await sb.from("p3b_engagements").update({ card_brand: pm.card.brand, card_last4: pm.card.last4 }).in("id", engs.map((e: any) => e.id));
  const { data: nx } = await sb.from("p3b_installments").select("amount, due_date, label, e:p3b_engagements!inner(currency)")
    .in("engagement_id", engs.map((e: any) => e.id)).eq("payment_status", "Pending").order("due_date").limit(1);
  const n: any = nx?.[0];
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email;
  const brand = String(pm.card.brand).charAt(0).toUpperCase() + String(pm.card.brand).slice(1);
  await sb.from("cadence_outbox").insert({
    engagement_id: engs[0].id, program: "BILLING", type: "card_saved", to_email: "info@thecertifyhub.com", bcc: [],
    lead_email: String(c.email).toLowerCase(),
    subject: "Card saved: " + name,
    html: '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#111">'
      + "<p><b>" + name + "</b> (" + c.email + ") saved a card through the secure link: <b>" + brand + " ending " + pm.card.last4 + "</b>"
      + (replaced ? " (replaces the card ending " + replaced + ")" : "") + ".</p>"
      + (n ? "<p>Next automatic charge: <b>" + money(Number(n.amount), n.e?.currency ?? "CAD") + "</b> on " + n.due_date + (n.label ? " (" + n.label + ")" : "") + ".</p>"
           : "<p>No scheduled payment is pending on this deal.</p>")
      + "<p>The reminders before each charge now show this card.</p></div>",
    send_date: new Date().toISOString().slice(0, 10), scheduled_for: new Date().toISOString(),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text();
  try {
    const sig = req.headers.get("stripe-signature");
    if (sig) {
      const sent = JSON.parse(raw);
      if (!/^evt_/.test(sent?.id ?? "")) return new Response("bad event", { status: 400 });
      const ev = await stripe("events/" + sent.id);   // authentic copy, read with our key
      const s = ev.data?.object;
      if (s?.metadata?.source === "save_card") {
        if (ev.type === "checkout.session.completed") await onCardSaved(s);
        return new Response("ok");
      }
      if (s?.metadata?.source !== "quick_charge") return new Response("ignored");
      if (ev.type === "checkout.session.completed") await onCompleted(s);
      if (ev.type === "checkout.session.expired") await sb.from("quick_charges").update({ status: "expired" }).eq("session_id", s.id).eq("status", "open");
      return new Response("ok");
    }
    const b = JSON.parse(raw || "{}");
    if (!(await checkKey(b.key))) return json({ error: "Not authorized. Check the key saved on this device." }, 401);
    if (b.action === "create") return await create(b);
    if (b.action === "list") {
      await sb.from("quick_charges").update({ status: "expired" }).eq("status", "open").lt("expires_at", new Date().toISOString());
      const { data } = await sb.from("quick_charges")
        .select("id,created_at,email,name,amount,currency,product,lang,status,paid_at,url,expires_at,card_brand,card_last4,engagement_id")
        .order("created_at", { ascending: false }).limit(30);
      return json({ items: data ?? [] });
    }
    if (b.action === "cancel") {
      const { data: row } = await sb.from("quick_charges").select("session_id,status").eq("id", b.id).single();
      if (row?.status !== "open") return json({ error: "Only an unpaid link can be cancelled." }, 400);
      await stripe("checkout/sessions/" + row.session_id + "/expire", {});
      await sb.from("quick_charges").update({ status: "cancelled" }).eq("id", b.id);
      return json({ ok: true });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
