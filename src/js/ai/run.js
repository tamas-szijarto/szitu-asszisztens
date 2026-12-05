// One generation: prompt -> Gemini -> cleaned result, with one retry when the answer does not fit the contract.
// Everything must finish within the edge function wall-clock limit (Supabase free tier: 150 s).
import { generateText } from "./gemini.js";
import { BadModelOutput, MAX_ROUNDS, normalizeResponse, systemPrompt, userMessage } from "./prompt.js";

const BUDGET_MS = 135_000, MIN_RETRY_MS = 30_000;

/** @param input validated input (see validateRequest)  @param cfg {{apiKey, model, thinking?, fetchImpl?}} */
export async function runGeneration(input, cfg) {
  const canAsk = input.round < MAX_ROUNDS && !input.skip;
  const system = systemPrompt(input, canAsk), user = userMessage(input);
  let note = "";
  const deadline = Date.now() + BUDGET_MS;
  for (let attempt = 0; ; attempt++) {
    const raw = await generateText({ apiKey: cfg.apiKey, model: cfg.model, thinking: cfg.thinking }, system, user, cfg.fetchImpl, note, Math.min(120_000, deadline - Date.now()));
    try {
      return normalizeResponse(raw, canAsk);
    } catch (e) {
      if (!(e instanceof BadModelOutput) || attempt === 1 || deadline - Date.now() < MIN_RETRY_MS) throw e;
      note = `Az előző válasz hibás volt (${e.message}). Add meg újra, a sémának megfelelően, 10–15 ponttal${canAsk ? "" : ", kérdés nélkül, status: ready"}.`;
    }
  }
}
