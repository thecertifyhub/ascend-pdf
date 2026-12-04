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

const text = (msg: string, status = 400) => new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

Deno.serve(async (req) => {
  try {
    const u = new URL(req.url);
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
