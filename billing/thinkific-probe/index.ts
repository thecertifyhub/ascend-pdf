// thinkific-probe (Jan 1, 2027): read-only helper for the assignment feedback build.
// Calls the Thinkific API with the THINKIFIC_API_TOKEN secret. Never writes to Thinkific.
// POST { mode: "auth" | "graphql" | "rest" | "file", query?, variables?, path?, url? } with header x-engine-secret.
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const TOKEN = Deno.env.get("THINKIFIC_API_TOKEN") ?? "";
const SUB = Deno.env.get("THINKIFIC_SUBDOMAIN") ?? "";
function heads(kind: string): Record<string, string> {
  if (kind === "bearer") return { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };
  return { "X-Auth-API-Key": TOKEN, "X-Auth-Subdomain": SUB, "Content-Type": "application/json" };
}
Deno.serve(async (req) => {
  const secret = req.headers.get("x-engine-secret");
  const { data: ps } = await sb.from("pr_settings").select("engine_secret").eq("id", 1).single();
  if (!secret || secret !== ps?.engine_secret) return json({ error: "unauthorized" }, 401);
  try {
    const b = await req.json();
    const auth = b.auth ?? "bearer";
    if (!TOKEN) return json({ error: "THINKIFIC_API_TOKEN not set" }, 500);
    if (b.mode === "auth") {
      const out: Record<string, unknown> = { token_len: TOKEN.length, has_sub: !!SUB };
      for (const k of ["bearer", "apikey"]) {
        const r = await fetch("https://api.thinkific.com/api/public/v1/users?limit=1", { headers: heads(k) });
        out["rest_" + k] = r.status;
        const g = await fetch("https://api.thinkific.com/stable/graphql", { method: "POST", headers: heads(k), body: JSON.stringify({ query: "{ __typename }" }) });
        out["gql_" + k] = g.status + " " + (await g.text()).slice(0, 200);
      }
      return json(out);
    }
    if (b.mode === "graphql") {
      const r = await fetch("https://api.thinkific.com/stable/graphql", { method: "POST", headers: heads(auth), body: JSON.stringify({ query: b.query, variables: b.variables ?? {} }) });
      return json({ status: r.status, body: await r.json().catch(() => null) });
    }
    if (b.mode === "rest") {
      if (!String(b.path ?? "").startsWith("/")) return json({ error: "path" }, 400);
      const r = await fetch("https://api.thinkific.com/api/public/v1" + b.path, { headers: heads(auth) });
      return json({ status: r.status, body: await r.json().catch(() => null) });
    }
    if (b.mode === "file") {
      const u = new URL(String(b.url));
      if (u.protocol !== "https:") return json({ error: "url" }, 400);
      const r = await fetch(u);
      const buf = new Uint8Array(await r.arrayBuffer());
      let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return json({ status: r.status, type: r.headers.get("content-type"), size: buf.length, b64: btoa(s) });
    }
    return json({ error: "mode" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
