// How a suggestion is produced:
//   proxy: POST {SZITU_API_BASE}/api/generate on a server that holds the Gemini key (Supabase edge function in
//          production, server/main.ts locally). The browser never sees or asks for a key.
//   demo:  `?demo=1` or the demo button: canned answers.
import { respond as mockRespond } from "./mock.js";

export const isDemo = () => new URLSearchParams(globalThis.location?.search ?? "").has("demo");
const BASE = () => (globalThis.SZITU_API_BASE || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, code = "error", status = 0) { super(message); this.code = code; this.status = status; }
}

/** Returns {status: "ready"|"needs_info"|"crisis"|"blocked", ...}; throws ApiError otherwise. */
export async function generate(input, round, { demo = isDemo(), fetchImpl = globalThis.fetch?.bind(globalThis) } = {}) {
  if (demo) return mockRespond(input, round);
  let res;
  try {
    res = await fetchImpl(`${BASE()}/api/generate`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, round, meLabels: undefined }), signal: AbortSignal.timeout(150_000),
    });
  } catch { throw new ApiError("network", "network"); }
  let data = null;
  try { data = await res.json(); } catch { /* not JSON: no AI service behind this URL */ }
  if (!res.ok || !data) {
    const code = data?.code || (!data ? "unavailable" : res.status === 429 ? "rate_limited" : "error");
    throw new ApiError(data?.error || `HTTP ${res.status}`, code, res.status);
  }
  return data;
}
