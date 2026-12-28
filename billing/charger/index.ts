// billing-charger: charges payment rows (p3b_installments of engagements with billing_mode = 'rows') on their due date.
//
// POST {"action":"run", secret}                   the daily run (pg_cron, billing_settings.charge_hour Toronto time):
//                                                  charges every Pending row due today or earlier whose retry date has come,
//                                                  then catches up anything not yet recorded or granted.
// POST {"action":"charge", secret, row_id}       charges one row now (manual, e.g. a test or a client asking to pay early).
// POST {"action":"preview", secret}               lists what the next run would charge, without charging.
// POST {"action":"sync_cards", secret}            links Stripe customers and saved cards to rows engagements (also part of run).
// POST {"action":"cancel_subs", secret}           cancels the old Stripe subscriptions queued in subscription_cancellations by an
//                                                  upgrade saved in the generator (also retried in the daily run). Email to Christian.
// POST Stripe webhook (stripe-signature)          invoice.paid of a charger invoice (the client paid the link himself)
//                                                  -> the row is marked paid like a successful charge.
// secret = pr_settings.engine_secret. Stripe key: STRIPE_SECRET_KEY.
//
// After a row is paid:  1) payment confirmation email (outbox, client's language).  2) Make "Charger: record payment"
//                          (billing_settings.record_hook): Zoho invoice + payment.  3) When every row due on or before the
//                          program start date is paid: program_access_fire (welcome email + portal login), then Make
//                          "Program access" (billing_settings.access_hook): Thinkific + ClassMarker for the CMRP platform.
// Partner deals (p3b_engagements.partner_name set, Dec 14, 2026): the client pays through the partner (mobile money);
//   nothing is charged, no Stripe link or card wording is sent. On the due date Christian gets an alert, and again 7 days
//   later if still not received. Christian marks the payment received in Deals (deals_partner_paid), which calls
//   after_paid: confirmation email that names the partner, then program access when due. No Zoho recording (no Stripe charge).
// Charge mode (Dec 28, 2026): billing_settings.charge_mode = 'invoice' (Stripe invoice per row, 0.4% Invoicing fee) or
// 'direct' (off-session PaymentIntent on the saved card, no Stripe invoice). In direct mode a failed charge sends the
// row's own pay link (save-card?r=<row>, Stripe Checkout, card saved) instead of the invoice link. A row that already has
// an open Stripe invoice keeps the invoice path until that invoice is paid or voided, so a client can never pay twice.
// Manual {"action":"charge", row_id, mode:"direct"} forces one mode for a test.
// A failed charge: payment link emailed to the client at once, alert to Christian, automatic retries on the
// retry_days after the due date (3 and 7), alert at suspend_after_days (10) if still unpaid.
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const todayTO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
const addDays = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

class StripeError extends Error { constructor(msg: string, public code?: string, public status?: number, public raw?: any) { super(msg); } }
async function stripe(path: string, params?: Record<string, string>, idem?: string, method?: string) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const h: Record<string, string> = { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" };
  if (idem) h["Idempotency-Key"] = idem;
  const r = await fetch("https://api.stripe.com/v1/" + path, { method: method ?? (params ? "POST" : "GET"), headers: h, body: params ? new URLSearchParams(params).toString() : undefined });
  const j = await r.json();
  if (!r.ok) throw new StripeError(j?.error?.message ?? ("Stripe " + r.status), j?.error?.decline_code ?? j?.error?.code, r.status, j?.error);
  return j;
}

const money = (n: number, cur: string, fr: boolean) => fr
  ? Number(n).toLocaleString("fr-CA", { minimumFractionDigits: n % 1 ? 2 : 0 }) + " $" + (cur === "USD" ? " US" : "")
  : "$" + Number(n).toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0 }) + " " + cur;
// Client-facing name of a partner (Dec 14, 2026): the partner is never named to the client (same rule as public.partner_label)
const partnerLabel = (p: string, fr: boolean) => /^marius/i.test(p)
  ? (fr ? "notre représentant pour l'Afrique de l'Ouest" : "our West African representative")
  : (fr ? "notre représentant régional" : "our regional representative");
const frLabel = (l: string) => l.replace(/^Deposit$/, "Dépôt").replace(/^Deposit (\d+) of (\d+)$/, "Dépôt $1 sur $2").replace(/^Installment (\d+) of (\d+)$/, "Versement $1 sur $2");
const dateLong = (iso: string, fr: boolean) => new Date(iso + "T12:00:00Z").toLocaleDateString(fr ? "fr-CA" : "en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const payLink = (rowId: string) => "https://jbncsigalbtfwkxpgwso.supabase.co/functions/v1/save-card?r=" + rowId;

// Direct mode: close any open pay link of this row before charging it, so the client cannot pay it twice.
// Returns true if a link was already paid (the row is then paid by the quick-charge webhook: do not charge).
async function closeRowLinks(rowId: string) {
  const { data: qs } = await sb.from("quick_charges").select("id, status, session_id").eq("note", "row:" + rowId).eq("status", "open");
  for (const q of qs ?? []) {
    if (!q.session_id) { await sb.from("quick_charges").update({ status: "expired" }).eq("id", q.id); continue; }
    const s = await stripe("checkout/sessions/" + q.session_id);
    if (s.status === "complete" || s.payment_status === "paid") return true;
    if (s.status === "open") await stripe("checkout/sessions/" + q.session_id + "/expire", {}, "exp-" + q.session_id);
    await sb.from("quick_charges").update({ status: "expired" }).eq("id", q.id);
  }
  return false;
}

async function settings() { const { data } = await sb.from("billing_settings").select("*").eq("id", 1).single(); return data; }

async function loadRow(id: string) {
  const { data } = await sb.from("p3b_installments")
    .select("*, e:p3b_engagements!inner(id, billing_mode, product, product_name, currency, program_start_date, access_sent_at, status, self_paced, client_id, partner_name, awaiting_approval, c:p3b_clients!inner(id, email, first_name, last_name, language, stripe_customer_id, zoho_customer_id))")
    .eq("id", id).single();
  if (data) {
    // Referral credit (Dec 7, 2026): credit = share of the client's credit on a Pending row, or the credit used on a Paid row.
    const { data: cr } = await sb.rpc("row_credit", { p_row: id });
    (data as any).credit = Number(cr ?? 0);
    (data as any).due = Math.round((Number((data as any).amount) - Number(cr ?? 0)) * 100) / 100;
  }
  return data as any;
}
const creditNote = (row: any, fr: boolean) => Number(row.credit) > 0
  ? (fr ? ", après votre crédit de recommandation de " : ", after your referral credit of ") + money(Number(row.credit), row.e.currency ?? "CAD", fr) : "";

// Dec 28, 2026: week = the row's number, so two emails of the same type for the same client on the same day
// (two payments, or a payment and a retry) are both kept by the outbox's once-per-day guard. Returns false
// when the email was not queued (a real duplicate counts as queued), so the caller never marks it as sent.
async function outbox(row: any, type: string, to: string, subject: string, html: string) {
  const { error } = await sb.from("cadence_outbox").insert({ engagement_id: row.engagement_id, program: "BILLING", type, week: row.installment_number ?? null,
    to_email: to, bcc: [], lead_email: row.e.c.email, subject, html, send_date: todayTO(), scheduled_for: new Date().toISOString() });
  if (error && error.code !== "23505") { console.error("outbox", type, row.id, error.message); return false; }
  return true;
}

const wrap = (inner: string) => '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:640px">' + inner + "</div>";
// Standard signature (Dec 5, 2026), same text as public.email_sig_html() in the database
const sig = (fr: boolean) => "<p>" + (fr ? "Cordialement," : "Best regards,") + "<br><br><strong>Christian Dimene, PMP, CMRP, CAMA, PSM</strong><br>"
  + (fr ? "Stratège de carrière pour les professionnels de la maintenance et de la fiabilité<br>Fondateur et consultant principal"
        : "Career Strategist for Maintenance &amp; Reliability Professionals<br>Founder &amp; Principal Consultant")
  + '<br><strong style="color:#245741;">Ascend Leadership Group Inc.</strong><br>Toronto | Ontario | Canada<br>'
  + (fr ? "Cellulaire : " : "Cell: ") + "+1 (905) 516-9367<br><br><em>"
  + (fr ? "Gratuit : obtenez votre feuille de route de carrière personnalisée &rarr;" : "Free: get your personalized career roadmap &rarr;")
  + '</em><br><a href="https://ascendleadershipgroup.ca/roadmap-intake/?src=signature" style="color:#245741;">https://ascendleadershipgroup.ca/roadmap-intake/?src=signature</a></p>';

// ---- the client could not be charged: payment link now, retries announced ----
function failedEmail(row: any, s: any) {
  const c = row.e.c, fr = c.language === "FR", amt = money(Number(row.due), row.e.currency ?? "CAD", fr);
  const lbl = fr ? frLabel(row.label ?? "") : (row.label ?? "");
  const btn = '<p style="margin:22px 0"><a href="' + row.hosted_invoice_url + '" style="background:#245741;color:#fff;padding:12px 26px;border-radius:6px;text-decoration:none;font-weight:bold">'
    + (fr ? "Effectuer le paiement" : "Complete the payment") + "</a></p>";
  const subject = fr ? "Votre paiement n'a pas pu être traité" : "Your payment could not be processed";
  const html = wrap(fr
    ? "<p>Bonjour " + c.first_name + ",</p><p>Nous n'avons pas pu prélever le paiement de <strong>" + amt + "</strong> (" + lbl + ") prévu le " + dateLong(row.due_date, true)
      + " sur la carte enregistrée.</p><p>Vous pouvez le régler dès maintenant avec le bouton ci-dessous, avec la même carte ou une autre :</p>" + btn
      + "<p>Sans action de votre part, nous tenterons à nouveau le prélèvement automatiquement dans les prochains jours. Si le paiement n'est pas régularisé dans les "
      + s.suspend_after_days + " jours suivant la date prévue, l'accès au programme est suspendu, conformément à votre entente.</p>" + sig(true)
    : "<p>Hi " + c.first_name + ",</p><p>We could not charge the payment of <strong>" + amt + "</strong> (" + lbl + ") due on " + dateLong(row.due_date, false)
      + " to the card on file.</p><p>You can complete it now with the button below, using the same card or another one:</p>" + btn
      + "<p>If no action is taken, we will retry the charge automatically over the next few days. If the payment is not completed within "
      + s.suspend_after_days + " days of the due date, program access is suspended, as set out in your agreement.</p>" + sig(false));
  return { subject, html };
}

async function alert(row: any, s: any, subject: string, body: string) {
  const c = row.e.c;
  await outbox(row, "billing_alert", s.alert_email, subject + ": " + c.first_name + " " + c.last_name,
    wrap("<p><b>" + c.first_name + " " + c.last_name + "</b> (" + c.email + ")<br>" + (row.label ?? "") + ", " + money(Number(row.due), row.e.currency ?? "CAD", false)
      + ", due " + row.due_date + "</p><p>" + body + "</p>"));
}

// ---- after a payment: confirmation email, Zoho (Make), then program access when due ----
async function chargeIdFor(row: any) {
  try {
    if (row.stripe_payment_intent && !row.quick_charge_id) {
      // Direct charge (Dec 28, 2026): no Stripe invoice, the receipt is the charge's receipt page.
      const pi = await stripe("payment_intents/" + row.stripe_payment_intent);
      if (pi.status === "succeeded") {
        const chId = typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id ?? null;
        let url: string | null = null;
        if (chId) { try { const ch = await stripe("charges/" + chId); url = ch.receipt_url ?? null; } catch (_) { /* email goes without the button */ } }
        return { charge: chId, url };
      }
    }
    if (row.stripe_invoice_id && !row.quick_charge_id) { const inv = await stripe("invoices/" + row.stripe_invoice_id); return { charge: inv.charge ?? null, url: inv.hosted_invoice_url ?? null }; }
    if (row.quick_charge_id) {
      const { data: q } = await sb.from("quick_charges").select("payment_intent").eq("id", row.quick_charge_id).single();
      if (q?.payment_intent) {
        // Paid through a pay link (Checkout): no Stripe invoice, so the receipt is the charge's receipt page (Dec 7, 2026).
        const pi = await stripe("payment_intents/" + q.payment_intent);
        const chId = typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id ?? null;
        let url: string | null = null;
        if (chId) { try { const ch = await stripe("charges/" + chId); url = ch.receipt_url ?? null; } catch (_) { /* email goes without the button */ } }
        return { charge: chId, url };
      }
    }
  } catch (_) { /* recorded later by the catch-up */ }
  return { charge: null, url: null };
}

function paidEmail(row: any, receipt: string | null) {
  const c = row.e.c, fr = c.language === "FR", amt = money(Number(row.due), row.e.currency ?? "CAD", fr);
  const lbl = (fr ? frLabel(row.label ?? "") : (row.label ?? "")) + creditNote(row, fr);
  const btn = receipt ? '<p style="margin:22px 0"><a href="' + receipt + '" style="background:#245741;color:#fff;padding:12px 26px;border-radius:6px;text-decoration:none;font-weight:bold">'
    + (fr ? "Télécharger le reçu" : "Download receipt") + "</a></p>" : "";
  return {
    subject: fr ? "Confirmation de paiement" : "Payment confirmation",
    html: wrap(fr
      ? "<p>Bonjour " + c.first_name + ",</p><p>Nous confirmons la réception de votre paiement de <strong>" + amt + "</strong> (" + lbl + ")"
        + (row.e.partner_name ? ", effectué auprès de " + partnerLabel(row.e.partner_name, true) : "") + ".</p>" + btn
        + "<p>Merci de votre confiance.</p>" + sig(true)
      : "<p>Hi " + c.first_name + ",</p><p>We confirm that we have received your payment of <strong>" + amt + "</strong> (" + lbl + ")"
        + (row.e.partner_name ? ", made through " + partnerLabel(row.e.partner_name, false) : "") + ".</p>" + btn
        + "<p>Thank you for your trust.</p>" + sig(false)),
  };
}

async function afterPaid(rowId: string, sendEmail = true) {
  const s = await settings();
  const row = await loadRow(rowId);
  if (!row || row.payment_status !== "Paid") return;
  if (!row.recorded_at && !(Number(row.due) > 0)) {
    await sb.from("p3b_installments").update({ recorded_at: new Date().toISOString(), notified_at: row.notified_at ?? new Date().toISOString() }).eq("id", row.id);
    row.recorded_at = new Date().toISOString();
  }
  if (!row.recorded_at && row.e.partner_name) {
    // Partner payment marked received in Deals: confirmation email (even from the catch-up), no Stripe charge to record.
    if (!row.notified_at) {
      const m = paidEmail(row, null);
      await outbox(row, "billing_paid", row.e.c.email, m.subject, m.html);
    }
    await sb.from("p3b_installments").update({ notified_at: row.notified_at ?? new Date().toISOString(), recorded_at: new Date().toISOString() }).eq("id", row.id);
    row.recorded_at = new Date().toISOString();
  }
  if (!row.recorded_at) {
    const { charge, url } = await chargeIdFor(row);
    if (sendEmail && !row.notified_at) {
      const m = paidEmail(row, url ?? (row.stripe_invoice_id && !row.stripe_payment_intent ? row.hosted_invoice_url : null));
      if (await outbox(row, "billing_paid", row.e.c.email, m.subject, m.html))
        await sb.from("p3b_installments").update({ notified_at: new Date().toISOString() }).eq("id", row.id);
    }
    if (s.record_hook && charge) {
      const r = await fetch(s.record_hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        row_id: row.id, engagement_id: row.engagement_id, label: row.label, kind: row.kind, amount: Number(row.due), credit: Number(row.credit), currency: row.e.currency ?? "CAD",
        paid_at: row.paid_at, charge_id: charge, stripe_invoice_id: row.stripe_invoice_id, product_name: row.e.product_name,
        email: row.e.c.email, first_name: row.e.c.first_name, last_name: row.e.c.last_name, language: row.e.c.language,
        zoho_customer_id: row.e.c.zoho_customer_id }) });
      if (r.ok) await sb.from("p3b_installments").update({ recorded_at: new Date().toISOString() }).eq("id", row.id);
    }
  }
  await maybeAccess(row.engagement_id, s);
}

async function maybeAccess(engagementId: string, s: any) {
  const { data: e } = await sb.from("p3b_engagements").select("id, program_start_date, access_sent_at, billing_mode").eq("id", engagementId).single();
  if (!e || e.access_sent_at || e.billing_mode !== "rows" || !e.program_start_date) return;
  const { data: rows } = await sb.from("p3b_installments").select("payment_status, due_date").eq("engagement_id", engagementId);
  const before = (rows ?? []).filter((r: any) => r.due_date && r.due_date <= e.program_start_date);
  if (!before.length || before.some((r: any) => r.payment_status !== "Paid")) return;
  if (!s.access_hook) return;                       // the Make platform step must exist before anything is sent
  // claim it first so two runs never send it twice
  const { data: claimed } = await sb.from("p3b_engagements").update({ access_sent_at: new Date().toISOString() })
    .eq("id", engagementId).is("access_sent_at", null).select("id");
  if (!claimed?.length) return;
  const { data: d, error } = await sb.rpc("program_access_fire", { p_id: engagementId });   // welcome email + portal login
  if (error) { await sb.from("p3b_engagements").update({ access_sent_at: null }).eq("id", engagementId); throw new Error(error.message); }
  if (d?.gets_cmrp_platform) await fetch(s.access_hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
}

// ---- charge one row ----
async function charge(rowId: string, manual = false, modeOverride?: string) {
  const s = await settings();
  const row = await loadRow(rowId);
  if (!row) return { row: rowId, result: "not found" };
  if (row.payment_status !== "Pending") return { row: rowId, result: "not pending (" + row.payment_status + ")" };
  if (row.e.billing_mode !== "rows" || row.e.status !== "active") return { row: rowId, result: "engagement not billed by rows / not active" };
  // Dec 16, 2026: the client has not approved this schedule yet. Never charged (not even a manual charge) until
  // p3b_engagements.awaiting_approval is set back to false. Christian is alerted once, on the due date.
  if (row.e.awaiting_approval) {
    if (row.last_error !== "awaiting client approval") {
      await sb.from("p3b_installments").update({ last_error: "awaiting client approval", last_attempt_at: new Date().toISOString() }).eq("id", row.id);
      if (!manual) await alert(row, s, "Not charged: awaiting client approval",
        "This payment is due today but nothing was charged: the client has not approved the schedule yet (deal on hold). Once the client confirms, remove the hold and the payment is charged at the next run (10 AM).");
    }
    return { row: rowId, result: "awaiting client approval" };
  }
  const c = row.e.c, cur = String(row.e.currency ?? "CAD").toLowerCase();
  if (!(Number(row.due) > 0)) {   // fully covered by a referral credit: nothing to charge
    await sb.from("p3b_installments").update({ payment_status: "Paid", paid_at: new Date().toISOString(), last_error: null }).eq("id", row.id).eq("payment_status", "Pending");
    await afterPaid(row.id);
    return { row: rowId, result: "paid by referral credit" };
  }
  if (row.e.partner_name) {
    // Paid through a partner: never charged. Alert on the due date, and once more 7 days later if still not received.
    const late = addDays(row.due_date, 7) <= todayTO();
    const stage = late ? "partner: still awaited" : "partner: awaiting payment";
    if (row.last_error !== stage && !(row.last_error === "partner: still awaited" && !late)) {
      await sb.from("p3b_installments").update({ last_error: stage, last_attempt_at: new Date().toISOString() }).eq("id", row.id);
      await alert(row, s, late ? "Partner payment still not received" : "Partner payment due today",
        (late ? "Seven days after the due date, this payment has not been marked received." : "Nothing is charged: this client pays through " + row.e.partner_name + ".")
        + " Collect it through " + row.e.partner_name + ", then mark it received in Deals (open the deal, Payment schedule, Mark received). The client gets the confirmation email then.");
    }
    return { row: rowId, result: "partner (" + row.e.partner_name + ")" };
  }
  let hasCard = !!c.stripe_customer_id;
  let cardId: string | null = null;
  if (hasCard) {
    try {
      const cu = await stripe("customers/" + c.stripe_customer_id);
      const dpm = cu.invoice_settings?.default_payment_method;
      cardId = (typeof dpm === "string" ? dpm : dpm?.id) ?? (typeof cu.default_source === "string" ? cu.default_source : cu.default_source?.id) ?? null;
      hasCard = !!cardId;
    } catch (_) { /* keep trying with the customer; Stripe reports the real problem */ }
  }
  if (!hasCard) {
    // No card saved yet (Dec 4, 2026): alert Christian once per row, with the client's save-card link to resend.
    if (row.last_error !== "no card on file") {
      await sb.from("p3b_installments").update({ last_error: "no card on file", last_attempt_at: new Date().toISOString() }).eq("id", row.id);
      const link = "https://jbncsigalbtfwkxpgwso.supabase.co/functions/v1/save-card?r=" + row.id;
      const fr = c.language === "FR", amt = money(Number(row.due), row.e.currency ?? "CAD", fr), lbl = fr ? frLabel(row.label ?? "") : (row.label ?? "");
      const btn = '<p style="margin:22px 0"><a href="' + link + '" style="background:#245741;color:#fff;padding:12px 26px;border-radius:6px;text-decoration:none;font-weight:bold">' + (fr ? "Payer en toute sécurité" : "Pay securely") + "</a></p>";
      await outbox(row, "billing_due_link", c.email, fr ? "Votre paiement est dû aujourd'hui" : "Your payment is due today", wrap(fr
        ? "<p>Bonjour " + c.first_name + ",</p><p>Conformément à votre entente de service, votre paiement de <strong>" + amt + "</strong> (" + lbl + ") est dû aujourd'hui. Vous pouvez le régler en toute sécurité par carte avec le lien ci-dessous.</p>" + btn
          + "<p>Votre carte sera conservée de façon sécurisée par Stripe, notre processeur de paiement, et vos paiements suivants seront traités automatiquement à leurs dates prévues. Vous recevrez un rappel avant chaque prélèvement.</p>" + sig(true)
        : "<p>Hi " + c.first_name + ",</p><p>As per your service agreement, your payment of <strong>" + amt + "</strong> (" + lbl + ") is due today. You can pay it securely by card using the link below.</p>" + btn
          + "<p>Your card will be securely stored by Stripe, our payment processor, and your remaining payments will be processed automatically on their scheduled dates. You will receive a reminder before each charge.</p>" + sig(false)));
      await alert(row, s, "Payment due, no card on file", "Nothing was charged: this client has no card on file. They were emailed a secure payment link for this payment (paying it saves their card for the next ones).<br><a href=\"" + link + "\">" + link + "</a>");
    }
    return { row: rowId, result: "no card on file" };
  }
  const attempt = row.attempts + 1;
  // Direct mode, unless this row already has an open Stripe invoice (that invoice stays the only way to pay it).
  let mode = (modeOverride === "direct" || modeOverride === "invoice") ? modeOverride : (s.charge_mode === "direct" ? "direct" : "invoice");
  if (mode === "direct" && row.stripe_invoice_id) {
    try { const old = await stripe("invoices/" + row.stripe_invoice_id); if (!["void", "uncollectible"].includes(old.status)) mode = "invoice"; }
    catch (_) { mode = "invoice"; }
  }
  if (mode === "direct") return await chargeDirect(row, s, c, cur, cardId, attempt, manual);
  let inv: any = null;
  try {
    if (row.stripe_invoice_id) inv = await stripe("invoices/" + row.stripe_invoice_id);
    if (!inv || ["void", "uncollectible"].includes(inv.status)) {
      const desc = (row.label ?? "Payment") + " | " + (row.e.product_name ?? "") + (Number(row.credit) > 0 ? " | referral credit " + money(Number(row.credit), row.e.currency ?? "CAD", false) + " applied" : "");
      inv = await stripe("invoices", {
        customer: c.stripe_customer_id, collection_method: "charge_automatically", auto_advance: "false", currency: cur,
        pending_invoice_items_behavior: "exclude", description: desc,
        "metadata[source]": "charger", "metadata[row_id]": row.id, "metadata[engagement_id]": row.engagement_id,
      }, "inv-" + row.id);
      await stripe("invoiceitems", { customer: c.stripe_customer_id, invoice: inv.id, currency: cur,
        amount: String(Math.round(Number(row.due) * 100)), description: desc, "metadata[row_id]": row.id }, "ii-" + row.id);
      inv = await stripe("invoices/" + inv.id + "/finalize", { auto_advance: "false" }, "fin-" + row.id);
      await sb.from("p3b_installments").update({ stripe_invoice_id: inv.id, hosted_invoice_url: inv.hosted_invoice_url }).eq("id", row.id);
      row.hosted_invoice_url = inv.hosted_invoice_url;
    }
    if (inv.status !== "paid") inv = await stripe("invoices/" + inv.id + "/pay", {}, "pay-" + row.id + "-" + attempt);
    await sb.from("p3b_installments").update({ payment_status: "Paid", paid_at: new Date().toISOString(), attempts: attempt, last_attempt_at: new Date().toISOString(),
      last_error: null, next_attempt_on: null, stripe_invoice_id: inv.id, hosted_invoice_url: inv.hosted_invoice_url }).eq("id", row.id).eq("payment_status", "Pending");
    await afterPaid(row.id);
    return { row: rowId, result: "paid", invoice: inv.id };
  } catch (e) {
    const err = e as StripeError;
    if (!(err instanceof StripeError) || !inv) {   // could not even build the invoice: alert only, try again next run
      await sb.from("p3b_installments").update({ last_error: String(err.message), last_attempt_at: new Date().toISOString() }).eq("id", row.id);
      await alert(row, s, "Charger error", "The invoice could not be created: " + err.message + ". Nothing was charged. The next run tries again.");
      return { row: rowId, result: "error", error: err.message };
    }
    const firstFail = !row.failed_at;
    const next = s.retry_days.map((d: number) => addDays(row.due_date, d)).find((d: string) => d > todayTO()) ?? null;
    await sb.from("p3b_installments").update({ attempts: attempt, last_attempt_at: new Date().toISOString(), last_error: err.message,
      failed_at: row.failed_at ?? new Date().toISOString(), next_attempt_on: next, stripe_invoice_id: inv.id, hosted_invoice_url: inv.hosted_invoice_url }).eq("id", row.id);
    row.hosted_invoice_url = inv.hosted_invoice_url;
    if (firstFail) { const m = failedEmail(row, s); await outbox(row, "billing_failed", c.email, m.subject, m.html); }
    await alert(row, s, manual ? "Manual charge failed" : "Charge failed",
      "Stripe: " + err.message + ".<br>" + (firstFail ? "The client was emailed a payment link." : "Retry " + (attempt - 1) + " failed.")
      + (next ? " Next automatic retry: " + next + "." : " No automatic retry left.") + '<br><a href="' + inv.hosted_invoice_url + '">Payment link</a>');
    return { row: rowId, result: "failed", error: err.message, next_attempt_on: next };
  }
}

// ---- direct charge (no Stripe invoice) ----
async function chargeDirect(row: any, s: any, c: any, cur: string, cardId: string | null, attempt: number, manual: boolean) {
  const rowId = row.id;
  if (await closeRowLinks(row.id)) return { row: rowId, result: "already paid through its pay link" };
  const { data: fresh } = await sb.from("p3b_installments").select("payment_status").eq("id", row.id).single();
  if (fresh?.payment_status !== "Pending") return { row: rowId, result: "not pending (" + fresh?.payment_status + ")" };
  const desc = (row.label ?? "Payment") + " | " + (row.e.product_name ?? "") + (Number(row.credit) > 0 ? " | referral credit " + money(Number(row.credit), row.e.currency ?? "CAD", false) + " applied" : "");
  let pi: any = null;
  try {
    const p: Record<string, string> = {
      amount: String(Math.round(Number(row.due) * 100)), currency: cur, customer: c.stripe_customer_id,
      off_session: "true", confirm: "true", description: desc,
      "metadata[source]": "charger", "metadata[row_id]": row.id, "metadata[engagement_id]": row.engagement_id,
    };
    if (cardId) p.payment_method = cardId;
    // Same key for the same row and attempt: a repeated call never charges twice.
    pi = await stripe("payment_intents", p, "pi-" + row.id + "-" + attempt);
    if (pi.status !== "succeeded") throw new StripeError("Payment " + pi.status, pi.status, 402, { payment_intent: pi });
    await sb.from("p3b_installments").update({ payment_status: "Paid", paid_at: new Date().toISOString(), attempts: attempt, last_attempt_at: new Date().toISOString(),
      last_error: null, next_attempt_on: null, stripe_payment_intent: pi.id, hosted_invoice_url: null }).eq("id", row.id).eq("payment_status", "Pending");
    await afterPaid(row.id);
    return { row: rowId, result: "paid", payment_intent: pi.id };
  } catch (e) {
    const err = e as StripeError;
    const failedPi = err instanceof StripeError ? (err.raw?.payment_intent ?? null) : null;
    if (!(err instanceof StripeError) || (!failedPi && (err.status ?? 0) >= 500)) {
      // Network or Stripe outage: nothing is known to be charged. attempts is not increased, so the next run
      // repeats the same idempotency key and Stripe returns the same payment instead of a second one.
      await sb.from("p3b_installments").update({ last_error: String(err.message), last_attempt_at: new Date().toISOString() }).eq("id", row.id);
      await alert(row, s, "Charger error", "The charge could not be completed: " + err.message + ". The next run tries again with the same payment (never a second charge).");
      return { row: rowId, result: "error", error: err.message };
    }
    const firstFail = !row.failed_at;
    const next = s.retry_days.map((d: number) => addDays(row.due_date, d)).find((d: string) => d > todayTO()) ?? null;
    const link = payLink(row.id);
    await sb.from("p3b_installments").update({ attempts: attempt, last_attempt_at: new Date().toISOString(), last_error: err.message,
      failed_at: row.failed_at ?? new Date().toISOString(), next_attempt_on: next, stripe_payment_intent: failedPi?.id ?? null, hosted_invoice_url: link }).eq("id", row.id);
    row.hosted_invoice_url = link;
    if (firstFail) { const m = failedEmail(row, s); await outbox(row, "billing_failed", c.email, m.subject, m.html); }
    await alert(row, s, manual ? "Manual charge failed" : "Charge failed",
      "Stripe: " + err.message + ".<br>" + (firstFail ? "The client was emailed a payment link." : "Retry " + (attempt - 1) + " failed.")
      + (next ? " Next automatic retry: " + next + "." : " No automatic retry left.") + '<br><a href="' + link + '">Payment link</a>');
    return { row: rowId, result: "failed", error: err.message, next_attempt_on: next };
  }
}

async function dueRows() {
  const today = todayTO();
  const { data } = await sb.from("p3b_installments")
    .select("id, due_date, next_attempt_on, attempts, failed_at, e:p3b_engagements!inner(billing_mode, status)")
    .eq("payment_status", "Pending").lte("due_date", today).eq("e.billing_mode", "rows").eq("e.status", "active").order("due_date");
  return (data ?? []).filter((r: any) => !r.failed_at || (r.next_attempt_on && r.next_attempt_on <= today));
}

// Card on file (Dec 4, 2026): deposits paid through the registration-page links (card saved by Stripe) are
// linked here, so no Make change is needed. For every active rows engagement: find the client's Stripe customer
// by email if missing, make the newest saved card the customer's default for invoices if none is set, and copy
// the card brand / last 4 onto the engagement for the reminders and the day -21 email.
async function syncCards() {
  const { data } = await sb.from("p3b_engagements")
    .select("id, card_last4, c:p3b_clients!inner(id, email, stripe_customer_id)").eq("billing_mode", "rows").eq("status", "active").is("partner_name", null);
  const done: any[] = [];
  for (const e of (data ?? []) as any[]) {
    try {
      let cus = e.c.stripe_customer_id as string | null;
      if (!cus) {
        const q = "email:'" + String(e.c.email ?? "").trim().toLowerCase().replace(/'/g, "\\'") + "'";
        const r = await stripe("customers/search?query=" + encodeURIComponent(q) + "&limit=10");
        const withCard: any[] = [];
        for (const c of (r.data ?? []).sort((a: any, b: any) => b.created - a.created)) {
          const pm = await stripe("payment_methods?type=card&limit=1&customer=" + c.id);
          if (pm.data?.length) withCard.push(c);
        }
        cus = withCard[0]?.id ?? null;
        if (!cus) continue;
        await sb.from("p3b_clients").update({ stripe_customer_id: cus }).eq("id", e.c.id);
      }
      const cu = await stripe("customers/" + cus);
      let pmId: string | null = typeof cu.invoice_settings?.default_payment_method === "string" ? cu.invoice_settings.default_payment_method : cu.invoice_settings?.default_payment_method?.id ?? null;
      let pm: any = null;
      if (!pmId) {
        const l = await stripe("payment_methods?type=card&limit=1&customer=" + cus);
        pm = l.data?.[0] ?? null;
        if (!pm) continue;
        await stripe("customers/" + cus, { "invoice_settings[default_payment_method]": pm.id }, "dpm-" + cus + "-" + pm.id);
        pmId = pm.id;
      }
      if (!e.card_last4) {
        pm = pm ?? await stripe("payment_methods/" + pmId);
        if (pm?.card?.last4) await sb.from("p3b_engagements").update({ card_brand: pm.card.brand, card_last4: pm.card.last4 }).eq("id", e.id);
      }
      done.push({ engagement: e.id, customer: cus });
    } catch (err) { done.push({ engagement: e.id, error: String((err as Error)?.message ?? err) }); }
  }
  return done;
}

// ---- upgrades: cancel the old Stripe subscription the new deal replaces ----
async function cancelSubs() {
  const s = await settings();
  const { data } = await sb.from("subscription_cancellations").select("*").in("status", ["pending", "failed"]).lt("attempts", 5);
  const out: any[] = [];
  for (const c of data ?? []) {
    let status = "done", error: string | null = null;
    try {
      const sub = await stripe("subscriptions/" + c.stripe_subscription_id);
      if (sub.status !== "canceled") await stripe("subscriptions/" + c.stripe_subscription_id, undefined, undefined, "DELETE");
    } catch (e) { status = "failed"; error = String((e as Error).message ?? e); }
    await sb.from("subscription_cancellations").update({ status, error, attempts: (c.attempts ?? 0) + 1,
      done_at: status === "done" ? new Date().toISOString() : null }).eq("id", c.id);
    const subj = status === "done" ? "Subscription cancelled (upgrade): " : "ACTION NEEDED, subscription NOT cancelled: ";
    const body = status === "done"
      ? "<p>The Stripe subscription <b>" + c.stripe_subscription_id + "</b> (" + (c.product ?? "") + ") was cancelled because a new deal was saved in the generator. The new payment schedule now bills this client.</p>"
      : "<p>The Stripe subscription <b>" + c.stripe_subscription_id + "</b> (" + (c.product ?? "") + ") could not be cancelled: " + error + "</p><p>Cancel it in Stripe now, otherwise the client may be charged twice. It will be retried in the next daily run.</p>";
    await sb.from("cadence_outbox").insert({ engagement_id: c.engagement_id, program: "BILLING", type: "billing_alert", to_email: s.alert_email, bcc: [],
      lead_email: c.client_email, subject: subj + (c.client_name ?? c.client_email), html: wrap(body), send_date: todayTO(), scheduled_for: new Date().toISOString() });
    out.push({ sub: c.stripe_subscription_id, status, error });
  }
  return out;
}

async function run() {
  const s = await settings();
  if (!s.enabled) return { skipped: "charger disabled" };
  const out: any[] = [];
  const subs = await cancelSubs();
  const cards = await syncCards();
  for (const r of await dueRows()) out.push(await charge(r.id));
  // catch-up: paid rows not yet recorded, access not yet granted
  const { data: unrec } = await sb.from("p3b_installments").select("id, e:p3b_engagements!inner(billing_mode)")
    .eq("payment_status", "Paid").is("recorded_at", null).eq("e.billing_mode", "rows").limit(50);
  for (const r of unrec ?? []) await afterPaid(r.id, false);
  // grace period over: alert once
  const { data: late } = await sb.from("p3b_installments").select("id, due_date, e:p3b_engagements!inner(billing_mode)")
    .eq("payment_status", "Pending").not("failed_at", "is", null).eq("e.billing_mode", "rows")
    .eq("due_date", addDays(todayTO(), -s.suspend_after_days));
  for (const r of late ?? []) { const row = await loadRow(r.id); await alert(row, s, "Grace period over", "Still unpaid " + s.suspend_after_days + " days after the due date. Per the agreement, the account is now to be suspended."); }
  return { subs, cards, charged: out };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text();
  try {
    if (req.headers.get("stripe-signature")) {
      const sent = JSON.parse(raw);
      if (!/^evt_/.test(sent?.id ?? "")) return new Response("bad event", { status: 400 });
      const ev = await stripe("events/" + sent.id);     // authentic copy, read with our key
      const inv = ev.data?.object;
      if (ev.type === "invoice.paid" && inv?.metadata?.source === "charger" && inv.metadata.row_id) {
        const { data: upd } = await sb.from("p3b_installments").update({ payment_status: "Paid", paid_at: new Date().toISOString(), next_attempt_on: null, last_error: null })
          .eq("id", inv.metadata.row_id).eq("payment_status", "Pending").select("id");
        if (upd?.length) await afterPaid(inv.metadata.row_id);
      }
      return new Response("ok");
    }
    const b = JSON.parse(raw || "{}");
    const { data: ps } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
    if (!b.secret || b.secret !== ps?.engine_secret) return json({ error: "unauthorized" }, 401);
    if (b.action === "run") return json(await run());
    if (b.action === "charge" && b.row_id) return json(await charge(b.row_id, true, b.mode));
    if (b.action === "sync_cards") return json({ cards: await syncCards() });
    if (b.action === "cancel_subs") return json({ subs: await cancelSubs() });
    if (b.action === "preview") return json({ due: await dueRows() });
    if (b.action === "after_paid" && b.row_id) { await afterPaid(b.row_id); return json({ ok: true }); }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
