// zoho-sign-draft: called by the agreement generator (v8) after a deal is saved.
// Renders the agreement HTML to PDF (Render ascend-pdf /pdf, WeasyPrint) and creates a Zoho Sign DRAFT:
//   recipient 1 = the client (signs first, private note in his language), recipient 2 = the Consultant.
//   The invisible text tags in the PDF place the fields. Nothing is sent: Christian reviews and clicks Send.
// The draft's request id is stored on the deal (sign_request_id), so the zoho-sign webhook matches it.
// Actions (JSON POST, "key" = the generator key):
//   status  -> { connected }
//   connect -> { client_id, client_secret, code }  one-time: exchanges a Self Client grant code for a refresh token (stored in Vault)
//   draft   -> { email, html, request_name }      returns { request_id, url }
//   list    -> {}                                  returns { requests: [{ request_id, request_name, status, created, modified, emails }] }
//   recall  -> { request_id }                      recalls a sent request (Dec 17, 2026)
//   submit  -> { request_id }                      sends a draft to its recipients (Dec 17, 2026)
// Zoho Canada data centre: accounts.zohocloud.ca / sign.zohocloud.ca
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ACCOUNTS = "https://accounts.zohocloud.ca";
const SIGN = "https://sign.zohocloud.ca/api/v1";
const PDF_URL = "https://ascend-pdf.onrender.com/pdf";
const ZS_HOME = "https://sign.zohocloud.ca/zs/110002477164#/requests/all";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function secret(name: string) {
  const { data } = await sb.rpc("service_secret", { p_name: name });
  return (data as string | null) ?? null;
}

// Client ID / Secret: Edge Function secrets set by Christian in the Supabase dashboard (preferred), else Vault.
const envId = () => Deno.env.get("ZOHO_SIGN_CLIENT_ID") ?? "";
const envSecret = () => Deno.env.get("ZOHO_SIGN_CLIENT_SECRET") ?? "";

async function accessToken() {
  const [vid, vsec, rt] = await Promise.all([secret("zoho_sign_client_id"), secret("zoho_sign_client_secret"), secret("zoho_sign_refresh_token")]);
  const id = envId() || vid, sec = envSecret() || vsec;
  if (!id || !sec || !rt) throw new Error("Zoho Sign is not connected yet.");
  const r = await fetch(ACCOUNTS + "/oauth/v2/token", { method: "POST",
    body: new URLSearchParams({ grant_type: "refresh_token", client_id: id, client_secret: sec, refresh_token: rt }) });
  const j = await r.json();
  if (!j.access_token) throw new Error("Zoho token refused: " + (j.error ?? r.status));
  return j.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch (_) { return json({ error: "bad json" }, 400); }
  const { data: ok } = await sb.rpc("generator_key_ok", { p_key: b.key ?? "" });
  if (ok !== true) return json({ error: "not authorised" }, 401);

  try {
    if (b.action === "status") {
      return json({ connected: !!(await secret("zoho_sign_refresh_token")), client_secrets_set: !!(envId() && envSecret()) });
    }

    if (b.action === "connect") {
      const id = envId() || String(b.client_id ?? "").trim(), sec = envSecret() || String(b.client_secret ?? "").trim(), code = String(b.code ?? "").trim();
      if (!id || !sec) return json({ error: "Add ZOHO_SIGN_CLIENT_ID and ZOHO_SIGN_CLIENT_SECRET in Supabase (Edge Functions > Secrets) first." }, 400);
      if (!code) return json({ error: "Paste the code from Generate Code." }, 400);
      const r = await fetch(ACCOUNTS + "/oauth/v2/token", { method: "POST",
        body: new URLSearchParams({ grant_type: "authorization_code", client_id: id, client_secret: sec, code }) });
      const j = await r.json();
      if (!j.refresh_token) return json({ error: "Zoho refused the code: " + (j.error ?? r.status) + ". Generate a new code (it expires after a few minutes) and try again." }, 400);
      // Only the refresh token is stored (Vault); the client ID / secret stay in the Edge Function secrets when set there.
      const { error } = await sb.rpc("zoho_sign_store", { p_client_id: envId() ? "" : id, p_client_secret: envSecret() ? "" : sec, p_refresh: j.refresh_token });
      if (error) throw new Error(error.message);
      return json({ connected: true });
    }

    // list (Dec 9, 2026): every Zoho Sign request with its recipients, so older signed agreements can be linked to their deals
    if (b.action === "list") {
      const tok = await accessToken();
      const out: unknown[] = [];
      for (let start = 1, page = 0; page < 20; page++) {
        const data = { page_context: { row_count: 100, start_index: start, sort_column: "created_time", sort_order: "DESC" } };
        const r = await fetch(SIGN + "/requests?data=" + encodeURIComponent(JSON.stringify(data)), { headers: { Authorization: "Zoho-oauthtoken " + tok } });
        const j = await r.json();
        if (j.status !== "success") throw new Error("Zoho Sign list: " + (j.message ?? r.status));
        for (const q of j.requests ?? []) {
          out.push({ request_id: q.request_id, request_name: q.request_name, status: q.request_status, created: q.created_time, modified: q.modified_time,
            emails: (q.actions ?? []).map((a: any) => String(a.recipient_email ?? "").toLowerCase()).filter(Boolean) });
        }
        if (!j.page_context?.has_more_rows) break;
        start += 100;
      }
      return json({ requests: out });
    }

    if (b.action === "draft") {
      // Signature tags must end with "*" or Zoho makes the field optional (Ahail, Dec 7, 2026: completed without a signature).
      // Fixed here so every generator file, old or new, produces required signature fields.
      const html = String(b.html ?? "").replace(/\{\{(Signature|S):(Recipient\d+|R\d+)(?!\*)/g, "{{$1:$2*");
      if (html.length < 500) return json({ error: "Generate the preview first." }, 400);
      const { data: info, error: iErr } = await sb.rpc("zoho_sign_draft_info", { p_email: b.email ?? "" });
      if (iErr) throw new Error(iErr.message);
      if (!info) return json({ error: "No saved deal for this email. Save the deal first." }, 400);
      if (info.signed_at) return json({ error: "This deal's agreement is already signed." }, 400);

      // 1. PDF
      const pdfKey = await secret("pdf_service_key");
      const filename = String(b.request_name || "Service Agreement").replace(/[^A-Za-z0-9 _.-]/g, "").trim().replace(/\s+/g, "_") + ".pdf";
      const pr = await fetch(PDF_URL, { method: "POST", headers: { "Content-Type": "application/json", "X-Api-Key": pdfKey ?? "" },
        body: JSON.stringify({ html, filename }) });
      if (!pr.ok) throw new Error("PDF service: " + pr.status + " " + (await pr.text()).slice(0, 200));
      const pdf = new Uint8Array(await pr.arrayBuffer());

      // 2. Zoho Sign draft
      const token = await accessToken();
      const data = { requests: {
        request_name: String(b.request_name || ("Service Agreement | " + info.client_name)).slice(0, 255),
        is_sequential: true,
        expiration_days: info.expiration_days,
        email_reminders: true,
        reminder_period: info.reminder_period,
        actions: [
          { recipient_name: info.client_name, recipient_email: info.client_email, action_type: "SIGN", signing_order: 1,
            verify_recipient: false, private_notes: info.note },
          { recipient_name: info.consultant_name, recipient_email: info.consultant_email, action_type: "SIGN", signing_order: 2,
            verify_recipient: false },
        ],
      } };
      const fd = new FormData();
      fd.append("file", new Blob([pdf], { type: "application/pdf" }), filename);
      fd.append("data", JSON.stringify(data));
      const zr = await fetch(SIGN + "/requests", { method: "POST", headers: { Authorization: "Zoho-oauthtoken " + token }, body: fd });
      const zj = await zr.json();
      if (zj.code !== 0 || !zj.requests?.request_id) throw new Error("Zoho Sign: " + (zj.message ?? zr.status));
      const rid = String(zj.requests.request_id);
      await sb.from("p3b_engagements").update({ sign_request_id: rid, sign_request_name: data.requests.request_name }).eq("id", info.engagement_id);
      const fields = (zj.requests.actions ?? []).reduce((n: number, a: any) => n + (a.fields?.length ?? 0), 0);
      return json({ request_id: rid, status: zj.requests.request_status, fields, url: ZS_HOME.replace("#/requests/all", "#/request/new/" + rid),
        replaced_previous: info.existing_request && info.existing_request !== rid ? info.existing_request : null,
        pages: pr.headers.get("X-Pages") });
    }
    // Dec 17, 2026: recall a sent request (the client can no longer sign it), and send a draft for signature.
    if (b.action === "recall" && b.request_id) {
      const token = await accessToken();
      const r = await fetch(SIGN + "/requests/" + encodeURIComponent(String(b.request_id)) + "/recall", { method: "POST", headers: { Authorization: "Zoho-oauthtoken " + token } });
      const j = await r.json();
      if (j.code !== 0) throw new Error("Zoho Sign recall: " + (j.message ?? r.status));
      return json({ recalled: String(b.request_id), status: j.requests?.request_status ?? "recalled" });
    }
    if (b.action === "submit" && b.request_id) {
      const token = await accessToken();
      const r = await fetch(SIGN + "/requests/" + encodeURIComponent(String(b.request_id)) + "/submit", { method: "POST", headers: { Authorization: "Zoho-oauthtoken " + token } });
      const j = await r.json();
      if (j.code !== 0) throw new Error("Zoho Sign submit: " + (j.message ?? r.status));
      return json({ submitted: String(b.request_id), status: j.requests?.request_status ?? null });
    }
    // Read-only checks of a sent request (Dec 7, 2026): its fields, and the signed PDF (base64).
    if (b.action === "inspect" && b.request_id) {
      const token = await accessToken();
      const r = await fetch(SIGN + "/requests/" + encodeURIComponent(String(b.request_id)), { headers: { Authorization: "Zoho-oauthtoken " + token } });
      const j = await r.json();
      const acts = (j.requests?.actions ?? []).map((a: any) => ({ name: a.recipient_name, email: a.recipient_email, status: a.action_status,
        signed: a.signed_time ?? null, fields: (a.fields ?? []).map((f: any) => ({ type: f.field_type_name, label: f.field_label, mandatory: f.is_mandatory,
          page: f.page_no, x: f.x_coord, y: f.y_coord, w: f.abs_width, h: f.abs_height, value: f.field_value ?? null, font: f.text_property ?? null })) }));
      return json({ status: j.requests?.request_status, actions: acts });
    }
    // Tag test: renders the given HTML, creates a throwaway draft (Christian + info@ as recipients, never sent),
    // reports which fields Zoho placed and whether they are mandatory, then deletes the draft.
    if (b.action === "tag_test" && b.html) {
      const pdfKey = await secret("pdf_service_key");
      const pr = await fetch(PDF_URL, { method: "POST", headers: { "Content-Type": "application/json", "X-Api-Key": pdfKey ?? "" },
        body: JSON.stringify({ html: String(b.html), filename: "tag_test.pdf" }) });
      if (!pr.ok) throw new Error("PDF service: " + pr.status);
      const pdf = new Uint8Array(await pr.arrayBuffer());
      const token = await accessToken();
      const fd = new FormData();
      fd.append("file", new Blob([pdf], { type: "application/pdf" }), "tag_test.pdf");
      fd.append("data", JSON.stringify({ requests: { request_name: "TAG TEST (delete)", is_sequential: true, actions: [
        { recipient_name: "Test One", recipient_email: "info@thecertifyhub.com", action_type: "SIGN", signing_order: 1, verify_recipient: false },
        { recipient_name: "Test Two", recipient_email: "christian.dimene@thecertifyhub.com", action_type: "SIGN", signing_order: 2, verify_recipient: false } ] } }));
      const zr = await fetch(SIGN + "/requests", { method: "POST", headers: { Authorization: "Zoho-oauthtoken " + token }, body: fd });
      const zj = await zr.json();
      const rid = zj.requests?.request_id;
      const fields = (zj.requests?.actions ?? []).flatMap((a: any) => (a.fields ?? []).map((f: any) => ({ r: a.signing_order, type: f.field_type_name, mandatory: f.is_mandatory })));
      let deleted: unknown = null;
      if (rid) { const d = await fetch(SIGN + "/requests/" + rid + "/delete", { method: "PUT", headers: { Authorization: "Zoho-oauthtoken " + token } }); deleted = (await d.json())?.status ?? d.status; }
      return json({ code: zj.code, message: zj.message, fields, deleted });
    }
    if (b.action === "pdf" && b.request_id) {
      const token = await accessToken();
      const r = await fetch(SIGN + "/requests/" + encodeURIComponent(String(b.request_id)) + "/pdf", { headers: { Authorization: "Zoho-oauthtoken " + token } });
      const buf = new Uint8Array(await r.arrayBuffer());
      let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return json({ status: r.status, type: r.headers.get("content-type"), b64: btoa(s) });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
