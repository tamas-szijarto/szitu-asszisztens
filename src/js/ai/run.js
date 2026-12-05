// One generation: prompt -> Gemini -> cleaned result, with one retry when the answer does not fit the contract.
import { generateText } from "./gemini.js";
import { BadModelOutput, MAX_ROUNDS, normalizeResponse, systemPrompt, userMessage } from "./prompt.js";

/** @param input validated input (see validateRequest)  @param cfg {{apiKey, model, fetchImpl?}} */
export async function runGeneration(input, cfg) {
  const canAsk = input.round < MAX_ROUNDS && !input.skip;
  const system = systemPrompt(input, canAsk), user = userMessage(input);
  let note = "";
  for (let attempt = 0; ; attempt++) {
    const raw = await generateText({ apiKey: cfg.apiKey, model: cfg.model }, system, user, cfg.fetchImpl, note);
    try {
      return normalizeResponse(raw, canAsk);
    } catch (e) {
      if (!(e instanceof BadModelOutput) || attempt === 1) throw e;
      note = `Az előző válasz hibás volt (${e.message}). Add meg újra, a sémának megfelelően, 10–15 ponttal${canAsk ? "" : ", kérdés nélkül, status: ready"}.`;
    }
  }
}
