// Supabase edge function adapter: the same handler as server/main.ts, behind /functions/v1/generate.
// The page calls {SZITU_API_BASE}/api/generate, i.e. .../functions/v1/generate/api/generate, so the
// path is normalised to what the handler expects.
import { createHandler, envFromProcess } from "./server/handler.ts";

export function edgeHandler(get: (k: string) => string | undefined): (req: Request) => Promise<Response> {
  const api = createHandler(envFromProcess(get));
  return async (req) => {
    const url = new URL(req.url);
    url.pathname = "/api/generate";
    const body = req.method === "POST" ? await req.text() : undefined;
    return api(new Request(url, { method: req.method, headers: req.headers, body }));
  };
}
