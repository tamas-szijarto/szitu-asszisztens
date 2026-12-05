// Needs scripts/prepare-edge.sh to have run (CI does it). Exercises the Supabase function adapter without network.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { edgeHandler } from "../supabase/functions/generate/edge.ts";

const vars: Record<string, string> = { GEMINI_API_KEY: "KEY", ALLOWED_ORIGINS: "https://tamas-szijarto.github.io" };
const handle = edgeHandler((k) => vars[k]);
const req = (origin: string, body: unknown, method = "POST") =>
  new Request("https://abcdefghijklmnopqrst.supabase.co/functions/v1/generate/api/generate", { method, headers: { origin, "content-type": "application/json" }, body: method === "POST" ? JSON.stringify(body) : undefined });

Deno.test("edge function: GitHub Pages origin allowed (CORS), others refused, key never returned", async () => {
  const pre = await handle(req("https://tamas-szijarto.github.io", null, "OPTIONS"));
  assertEquals(pre.status, 204);
  assertEquals(pre.headers.get("access-control-allow-origin"), "https://tamas-szijarto.github.io");
  assertEquals((await handle(req("https://evil.example", { lang: "hu", situations: ["raise"] }))).status, 403);
  // the crisis path needs no Gemini call, so it exercises the whole adapter without network
  const res = await handle(req("https://tamas-szijarto.github.io", { lang: "hu", description: "nem akarok tovább élni" }));
  assertEquals(res.status, 200);
  const text = await res.text();
  assert(text.includes("116-123") && !text.includes("KEY"));
  assertEquals(res.headers.get("access-control-allow-origin"), "https://tamas-szijarto.github.io");
});
