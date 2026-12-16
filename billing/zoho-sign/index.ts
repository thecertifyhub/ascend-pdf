// zoho-sign: receives Zoho Sign webhooks (Settings > Developer Settings > Webhooks).
// Events used: RequestSigningSuccess (a recipient signed) and RequestCompleted (all signed).
// 1. Verifies X-ZS-WEBHOOK-SIGNATURE = base64(HMAC-SHA256(ZOHO_SIGN_WEBHOOK_SECRET, raw body)); anything else is acknowledged (200) and ignored.
// 2. agreement_signed(): matches the signer's email to his deal, records agreement_signed_at
//    (Christian's own emails are ignored; an unknown email alerts Christian, nothing goes to the client).
// 3. No card on the deal: checks Stripe for a card already saved on his customer (copies it to the deal);
//    still none: queues the save-card email (save_card_send). Reminders: save_card_reminders_fill (daily).
// Secrets: ZOHO_SIGN_WEBHOOK_SECRET (the key entered in Zoho Sign), STRIPE_SECRET_KEY.
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ok = (t = "ok") => new Response(t, { status: 200 });

async function hmacOk(raw: string, sig: string | null) {
  const secret = Deno.env.get("ZOHO_SIGN_WEBHOOK_SECRET");
  if (!secret || !sig) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const b64 = btoa(String.fromCharCode(...mac));
  if (b64.length !== sig.trim().length) return false;
  let d = 0;
  for (let i = 0; i < b64.length; i++) d |= b64.charCodeAt(i) ^ sig.trim().charCodeAt(i);
  return d === 0;
}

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

// A card already saved on the client's Stripe customer (e.g. a Quick charge before the deal was entered)
async function cardOnStripe(cus: string | null) {
  if (!cus) return null;
  const cu = await stripe("customers/" + cus);
  const dpm = cu.invoice_settings?.default_payment_method;
  const pmId = typeof dpm === "string" ? dpm : dpm?.id ?? null;
  const pm = pmId ? await stripe("payment_methods/" + pmId) : (await stripe("payment_methods?type=card&limit=1&customer=" + cus)).data?.[0] ?? null;
  if (!pm?.card) return null;
  if (!pmId) await stripe("customers/" + cus, { "invoice_settings[default_payment_method]": pm.id });
  return pm.card as { brand: string; last4: string };
}

async function linkCustomer(engagementId: string): Promise<string | null> {
  const { data: e } = await sb.from("p3b_engagements").select("client_id, c:p3b_clients!inner(id, email, stripe_customer_id)").eq("id", engagementId).single();
  const c: any = (e as any)?.c;
  if (!c) return null;
  if (c.stripe_customer_id) return c.stripe_customer_id;
  const email = String(c.email ?? "").trim().toLowerCase();
  if (!email) return null;
  const r = await stripe("customers/search?query=" + encodeURIComponent("email:'" + email.replace(/'/g, "\\'") + "'") + "&limit=10");
  for (const cu of (r.data ?? []).sort((a: any, b: any) => b.created - a.created)) {
    const pm = await stripe("payment_methods?type=card&limit=1&customer=" + cu.id);
    if (pm.data?.length) {
      await sb.from("p3b_clients").update({ stripe_customer_id: cu.id }).eq("id", c.id);
      return cu.id;
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return ok("zoho-sign webhook");   // Zoho's "Test URL" reachability check
  const raw = await req.text();
  // Unsigned or wrong signature (including Zoho's "Test Url" sample): answered 200 so the test passes, but nothing is processed.
  if (!(await hmacOk(raw, req.headers.get("x-zs-webhook-signature")))) return ok("received, not processed (no valid signature)");
  let body: any;
  try { body = JSON.parse(raw); } catch (_) { return ok("not json"); }
  const n = body?.notifications ?? {}, r = body?.requests ?? {};
  const op = String(n.operation_type ?? "");
  if (!["RequestSigningSuccess", "RequestCompleted"].includes(op)) return ok("ignored " + op);
  try {
    const { data: res, error } = await sb.rpc("agreement_signed", {
      p_email: n.performed_by_email ?? "", p_request_id: String(r.request_id ?? ""), p_request_name: r.request_name ?? "", p_op: op });
    if (error) throw new Error(error.message);
    if (!res?.engagement_id || res.card_on_file) return ok(res?.status ?? "done");
    // Dec 16, 2026: a deposit paid today is not linked to the client until the 10 AM charger run, so a client
    // without a Stripe customer is looked up by email here (newest customer with a saved card) before asking for a card.
    const cus = res.stripe_customer_id ?? await linkCustomer(res.engagement_id).catch(() => null);
    const card = await cardOnStripe(cus).catch(() => null);
    if (card) {
      await sb.from("p3b_engagements").update({ card_brand: card.brand, card_last4: card.last4 }).eq("id", res.engagement_id);
      await sb.from("agreement_sign_events").insert({ operation_type: op, performed_by_email: n.performed_by_email, request_id: String(r.request_id ?? ""),
        engagement_id: res.engagement_id, result: "card found on Stripe, copied to the deal" });
      return ok("card on file");
    }
    const { data: sent } = await sb.rpc("save_card_send", { p_eng: res.engagement_id, p_kind: "request" });
    return ok("save-card email: " + sent);
  } catch (e) {
    console.error(e);
    await sb.from("agreement_sign_events").insert({ operation_type: op, performed_by_email: n.performed_by_email, request_id: String(r.request_id ?? ""),
      result: "error", detail: String((e as Error)?.message ?? e) });
    return new Response("error", { status: 500 });
  }
});
