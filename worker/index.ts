// Cloudflare Worker: the AI proxy for the GitHub Pages site. Only POST /api/generate.
// GEMINI_API_KEY is a Worker secret (set by .github/workflows/pages.yml from the repository secret);
// it never reaches the browser.
import { createHandler, envFromProcess } from "../server/handler.ts";

export interface WorkerEnv {
  GEMINI_API_KEY?: string; GEMINI_MODEL?: string; ALLOWED_ORIGINS?: string; RATE_PER_HOUR?: string; DAILY_CAP?: string;
}

// One handler per isolate. Note: the rate limits are per isolate (in memory), so they are a soft guard;
// the daily cap also bounds the Gemini spend per isolate.
let handler: ((req: Request) => Promise<Response>) | null = null;

export default {
  fetch(req: Request, env: WorkerEnv): Promise<Response> {
    handler ??= createHandler(envFromProcess((k) => (env as Record<string, string | undefined>)[k]));
    return handler(req);
  },
};
