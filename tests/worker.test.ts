import { assert, assertEquals } from "jsr:@std/assert@1";
import worker from "../worker/index.ts";

const env = { GEMINI_API_KEY: "KEY", ALLOWED_ORIGINS: "https://tamas-szijarto.github.io" };
const req = (origin: string, body: unknown, method = "POST") =>
  new Request("https://szitu.example.workers.dev/api/generate", { method, headers: { origin, "content-type": "application/json" }, body: method === "POST" ? JSON.stringify(body) : undefined });

Deno.test("worker: GitHub Pages origin allowed (CORS), others refused, key never returned", async () => {
  const pre = await worker.fetch(req("https://tamas-szijarto.github.io", null, "OPTIONS"), env);
  assertEquals(pre.status, 204);
  assertEquals(pre.headers.get("access-control-allow-origin"), "https://tamas-szijarto.github.io");
  assertEquals((await worker.fetch(req("https://evil.example", { lang: "hu", situations: ["raise"] }), env)).status, 403);
  // crisis path needs no Gemini call, so it exercises the whole Worker without network
  const res = await worker.fetch(req("https://tamas-szijarto.github.io", { lang: "hu", description: "nem akarok tovább élni" }), env);
  assertEquals(res.status, 200);
  const text = await res.text();
  assert(text.includes("116-123") && !text.includes("KEY"));
  assertEquals(res.headers.get("access-control-allow-origin"), "https://tamas-szijarto.github.io");
});
