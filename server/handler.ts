// POST /api/generate: validates the selection, checks for crisis signals, asks Gemini, returns a cleaned result.
import { Blocked, GeminiError } from "../src/js/ai/gemini.js";
import { BadRequest, CRISIS_MESSAGE, hasCrisisSignal, validateRequest } from "../src/js/ai/prompt.js";
import { runGeneration } from "../src/js/ai/run.js";

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface Env { apiKey: string; model: string; thinking: string; allowedOrigins: string[]; perHour: number; dailyCap: number }
export interface Deps { fetch?: FetchLike; now?: () => number }

export function envFromProcess(get: (k: string) => string | undefined): Env {
  return {
    apiKey: get("GEMINI_API_KEY") ?? "",
    model: get("GEMINI_MODEL") || "gemini-3.8-flash",
    thinking: get("GEMINI_THINKING") ?? "low", // "" = model default (slower)
    allowedOrigins: (get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    perHour: Number(get("RATE_PER_HOUR")) || 10,
    dailyCap: Number(get("DAILY_CAP")) || 500,
  };
}

const MAX_BODY = 24_000;

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get("origin");
  // Same-origin requests carry no CORS need; cross-origin ones must be on the allow-list.
  if (origin && env.allowedOrigins.includes(origin)) {
    return { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
  }
  return { "Vary": "Origin" };
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" } });

export function createHandler(env: Env, deps: Deps = {}) {
  const now = deps.now ?? Date.now;
  const hits = new Map<string, number[]>();
  let day = Math.floor(now() / 86_400_000), today = 0;

  function allowed(ip: string): "ok" | "ip" | "cap" {
    const d = Math.floor(now() / 86_400_000);
    if (d !== day) { day = d; today = 0; }
    if (today >= env.dailyCap) return "cap";
    const recent = (hits.get(ip) ?? []).filter((t) => t > now() - 3_600_000);
    if (recent.length >= env.perHour) { hits.set(ip, recent); return "ip"; }
    recent.push(now()); hits.set(ip, recent); today++;
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => t > now() - 3_600_000)) hits.delete(k);
    return "ok";
  }

  return async function handle(req: Request): Promise<Response> {
    const h = cors(req, env);
    const url = new URL(req.url);
    if (url.pathname !== "/api/generate") return json({ error: "Not found" }, 404, h);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, h);
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin && !env.allowedOrigins.includes(origin)) return json({ error: "Origin not allowed" }, 403, h);
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: "Request too large" }, 413, h);
    let input;
    try { input = validateRequest(JSON.parse(text)); }
    catch (e) { return json({ error: e instanceof BadRequest ? e.message : "Invalid request" }, 400, h); }

    // Deterministic safety check first: no AI call, no quota used.
    if (hasCrisisSignal(input)) return json({ status: "crisis", message: (CRISIS_MESSAGE as Record<string, string>)[input.lang] }, 200, h);

    if (!env.apiKey) return json({ error: "The AI service is not configured", code: "not_configured" }, 503, h);

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
    const gate = allowed(ip);
    if (gate !== "ok") return json({ error: gate === "ip" ? "Too many requests, try again later" : "The daily limit has been reached, try again tomorrow", code: "rate_limited" }, 429, h);

    try {
      return json(await runGeneration(input, { apiKey: env.apiKey, model: env.model, thinking: env.thinking, fetchImpl: deps.fetch }), 200, h);
    } catch (e) {
      if (e instanceof Blocked) return json({ status: "blocked", error: "The AI service could not answer this request." }, 200, h);
      if (e instanceof GeminiError && e.status === 429) return json({ error: "The AI service is busy, try again in a minute", code: "busy" }, 503, h);
      console.error(e);
      // A short, key-free reason helps diagnosing (timeout, model error text, bad model output).
      const reason = e instanceof GeminiError ? `gemini ${e.status}${(e as GeminiError & { detail?: string }).detail ? ": " + (e as GeminiError & { detail?: string }).detail : ""}`
        : e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 160) : "unknown";
      return json({ error: "The suggestions could not be generated, please try again", code: "upstream", reason }, 502, h);
    }
  };
}
