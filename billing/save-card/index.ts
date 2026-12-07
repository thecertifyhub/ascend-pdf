// save-card: the client's secure link to save (or replace) the card used for scheduled payments.
//
// GET ?c=<p3b_clients.id>   (the link sent to the client; the id is a random UUID)
//   -> finds or creates the client's Stripe customer, opens a Stripe Checkout page in setup mode
//      (card saved, nothing charged) and redirects the client there.
// Each click creates a fresh Checkout page, so the link itself never expires.
// After saving: the client lands on the "card saved" page. The daily charger (syncCards) makes the newest
// saved card the default for the client's scheduled payments and copies its brand / last 4 to the engagement.
// Secret: STRIPE_SECRET_KEY.
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const DONE = "https://thecertifyhub.com/ascend-tools/card-saved.html";

async function stripe(path: string, params?: Record<string, string>) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method: params ? "POST" : "GET",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Stripe: " + (j?.error?.message ?? r.status));
  return j;
}

// GET ?r=<p3b_installments.id>: pay one scheduled payment by card. The card is saved for the following payments.
// Each click opens a fresh Stripe page (through a quick_charges row noted "row:<id>"); the quick-charge webhook marks the row paid.
async function payRow(rid: string) {
  if (!/^[0-9a-f-]{36}$/i.test(rid)) return text("This link is not valid. Please contact info@thecertifyhub.com.");
  const { data: r } = await sb.from("p3b_installments")
    .select("id, amount, label, payment_status, e:p3b_engagements!inner(id, currency, product_name, c:p3b_clients!inner(id, email, first_name, last_name, language, stripe_customer_id))")
    .eq("id", rid).maybeSingle();
  if (!r) return text("This link is not valid. Please contact info@thecertifyhub.com.");
  const e: any = r.e, c: any = e.c, fr = (c.language ?? "EN") === "FR";
  if (r.payment_status === "Paid") return new Response(null, { status: 303, headers: { Location: "https://ascendleadershipgroup.ca/payment-received/?lang=" + (fr ? "fr" : "en") } });
  let cus = c.stripe_customer_id as string | null;
  if (!cus) {
    const found = await stripe("customers?" + new URLSearchParams({ email: String(c.email).trim().toLowerCase(), limit: "1" }).toString());
    cus = found.data?.[0]?.id ?? (await stripe("customers", { email: String(c.email).trim().toLowerCase(), name: [c.first_name, c.last_name].filter(Boolean).join(" ") })).id;
    await sb.from("p3b_clients").update({ stripe_customer_id: cus }).eq("id", c.id);
  }
  const cur = String(e.currency ?? "CAD");
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ");
  // Referral credit (Dec 7, 2026): the client pays the row amount minus any credit applied to it.
  const { data: credit } = await sb.rpc("row_credit", { p_row: r.id });
  const due = Math.round((Number(r.amount) - Number(credit ?? 0)) * 100) / 100;
  if (!(due > 0)) return new Response(null, { status: 303, headers: { Location: "https://ascendleadershipgroup.ca/payment-received/?lang=" + (fr ? "fr" : "en") } });
  const { data: q, error } = await sb.from("quick_charges").insert({ email: String(c.email).toLowerCase(), name, amount: due, currency: cur,
    product: "OTHER", lang: fr ? "FR" : "EN", stripe_customer: cus, note: "row:" + r.id, engagement_id: e.id }).select("id").single();
  if (error) throw new Error(error.message);
  const label = (r.label ?? "Payment") + " | " + (e.product_name ?? "Ascend Leadership Group");
  const s = await stripe("checkout/sessions", {
    mode: "payment", customer: cus!,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": cur.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(Math.round(due * 100)),
    "line_items[0][price_data][product_data][name]": label,
    "payment_method_types[0]": "card",
    "payment_intent_data[setup_future_usage]": "off_session",
    "payment_intent_data[description]": label + " | " + name,
    "payment_intent_data[metadata][quick_id]": q.id,
    "payment_intent_data[metadata][source]": "quick_charge",
    "metadata[quick_id]": q.id, "metadata[source]": "quick_charge",
    locale: fr ? "fr-CA" : "en",
    expires_at: String(Math.floor(Date.now() / 1000) + 24 * 3600 - 60),
    success_url: "https://ascendleadershipgroup.ca/payment-received/?lang=" + (fr ? "fr" : "en"),
  });
  await sb.from("quick_charges").update({ session_id: s.id, url: s.url, expires_at: new Date(s.expires_at * 1000).toISOString() }).eq("id", q.id);
  return new Response(null, { status: 303, headers: { Location: s.url } });
}

const text = (msg: string, status = 400) => new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

Deno.serve(async (req) => {
  try {
    const u = new URL(req.url);
    const rid = u.searchParams.get("r") ?? "";
    if (rid) return await payRow(rid);
    const id = u.searchParams.get("c") ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return text("This link is not valid. Please contact info@thecertifyhub.com.");
    const { data: c } = await sb.from("p3b_clients")
      .select("id, email, first_name, last_name, language, currency, stripe_customer_id").eq("id", id).maybeSingle();
    if (!c?.email) return text("This link is not valid. Please contact info@thecertifyhub.com.");
    const fr = (u.searchParams.get("lang") ?? c.language ?? "EN").toUpperCase() === "FR";

    let cus = c.stripe_customer_id as string | null;
    if (!cus) {
      const found = await stripe("customers?" + new URLSearchParams({ email: String(c.email).trim().toLowerCase(), limit: "1" }).toString());
      cus = found.data?.[0]?.id ?? null;
      if (!cus) {
        const made = await stripe("customers", { email: String(c.email).trim().toLowerCase(),
          name: [c.first_name, c.last_name].filter(Boolean).join(" "), "preferred_locales[0]": fr ? "fr-CA" : "en" });
        cus = made.id;
      }
      await sb.from("p3b_clients").update({ stripe_customer_id: cus }).eq("id", c.id);
    }

    const s = await stripe("checkout/sessions", {
      mode: "setup",
      customer: cus!,
      currency: String(c.currency ?? "CAD").toLowerCase(),
      "payment_method_types[0]": "card",
      "setup_intent_data[metadata][source]": "save_card",
      "setup_intent_data[metadata][client_id]": c.id,
      "metadata[source]": "save_card",
      locale: fr ? "fr-CA" : "en",
      success_url: DONE + (fr ? "?lang=fr" : ""),
    });
    return new Response(null, { status: 303, headers: { Location: s.url } });
  } catch (e) {
    console.error(e);
    return text("Something went wrong while opening the secure card page. Please try again in a moment, or contact info@thecertifyhub.com.", 500);
  }
});
