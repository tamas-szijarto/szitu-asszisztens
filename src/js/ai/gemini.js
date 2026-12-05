// Minimal Gemini REST client (generateContent with JSON-schema output). `fetchImpl` is injectable for tests.
import { RESPONSE_SCHEMA } from "./prompt.js";

export class GeminiError extends Error {
  constructor(message, status, retryable = false) { super(message); this.status = status; this.retryable = retryable; }
}
export class Blocked extends Error {}

/** @param cfg {{apiKey: string, model: string, thinking?: string}} thinking: "low" | "high" | "" (model default) */
export async function generateText(cfg, system, user, fetchImpl = globalThis.fetch.bind(globalThis), retryNote = "", timeoutMs = 120_000) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: retryNote ? `${user}\n\n${retryNote}` : user }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA, temperature: 0.5, maxOutputTokens: 8192,
        ...(cfg.thinking ? { thinkingConfig: { thinkingLevel: cfg.thinking } } : {}) },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    console.error("gemini", res.status, body?.error?.message);
    const err = new GeminiError("The AI service rejected the request", res.status, res.status === 429 || res.status >= 500);
    err.detail = String(body?.error?.message ?? "").slice(0, 160);
    throw err;
  }
  const data = await res.json();
  if (data?.promptFeedback?.blockReason) throw new Blocked(String(data.promptFeedback.blockReason));
  const cand = data?.candidates?.[0];
  if (cand?.finishReason === "SAFETY" || cand?.finishReason === "PROHIBITED_CONTENT") throw new Blocked(cand.finishReason);
  const text = (cand?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  if (!text.trim()) { const e = new GeminiError("Empty answer from the AI service", 502, true); e.detail = `empty (finish: ${cand?.finishReason ?? "?"})`; throw e; }
  return text;
}
