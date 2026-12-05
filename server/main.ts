// Local / Deno Deploy entry point: serves the page (src/) and POST /api/generate.
//   GEMINI_API_KEY=... deno run --allow-net --allow-env --allow-read server/main.ts
import { createHandler, envFromProcess } from "./handler.ts";

const api = createHandler(envFromProcess((k) => Deno.env.get(k)));
const root = new URL("../src/", import.meta.url);
const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png" };

Deno.serve({ port: Number(Deno.env.get("PORT")) || 8000 }, async (req) => {
  const url = new URL(req.url);
  if (url.pathname.startsWith("/api/")) return api(req);
  const rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
  if (rel.includes("..")) return new Response("Not found", { status: 404 });
  try {
    const file = await Deno.readFile(new URL(rel, root));
    return new Response(file, { headers: { "Content-Type": TYPES[rel.split(".").pop() ?? ""] ?? "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
});
