// Entry point of the edge function `generate` (secrets: GEMINI_API_KEY, ALLOWED_ORIGINS, optional GEMINI_MODEL,
// RATE_PER_HOUR, DAILY_CAP). Run scripts/prepare-edge.sh first: it copies the shared code next to this file.
import { edgeHandler } from "./edge.ts";

Deno.serve(edgeHandler((k) => Deno.env.get(k)));
