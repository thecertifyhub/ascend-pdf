// sign-pdf-text (Jan 1, 2027): read-only helper. Returns the text of a Zoho Sign request's PDF, so Claude can read
// the price and schedule of an older signed agreement without downloading a 1 MB file through the chat.
// Call: POST { request_id } with header x-engine-secret (pr_settings.engine_secret). Returns { pages, text }.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const secret = req.headers.get("x-engine-secret");
  const { data: ps } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
  if (!secret || secret !== ps?.engine_secret) return json({ error: "unauthorized" }, 401);
  try {
    const b = await req.json();
    if (!/^\d+$/.test(String(b.request_id ?? ""))) return json({ error: "request_id" }, 400);
    const { data: gs } = await sb.from("generator_settings").select("push_key").limit(1).single();
    const r = await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/zoho-sign-draft", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pdf", request_id: String(b.request_id), key: gs?.push_key }) });
    const j = await r.json();
    if (!j.b64) return json({ error: "no pdf", detail: j }, 502);
    const bin = Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0));
    const pdf = await getDocumentProxy(bin);
    const { totalPages, text } = await extractText(pdf, { mergePages: true });
    return json({ pages: totalPages, text: String(text).replace(/\s+/g, " ").slice(0, Number(b.max ?? 60000)) });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
