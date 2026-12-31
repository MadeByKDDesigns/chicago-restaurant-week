import type { Env } from "./db";

export { CrwDb } from "./db";

const json = (data: unknown, status = 200) => Response.json(data, { status });

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const db = env.CRW_DB.getByName("main");

    try {
      if (url.pathname === "/api/ping") return json({ ok: true });

      if (url.pathname === "/api/votes" && request.method === "GET") {
        return json(await db.getVotes(url.searchParams.get("voter")));
      }

      if (url.pathname === "/api/votes" && request.method === "POST") {
        const body = await readBody(request);
        return json(await db.setVote(str(body.slug), str(body.voter), body.on !== false));
      }

      if (url.pathname === "/api/feedback" && request.method === "GET") {
        return json(await db.getFeedback(str(url.searchParams.get("restaurant")), url.searchParams.get("voter")));
      }

      if (url.pathname === "/api/feedback" && request.method === "POST") {
        const body = await readBody(request);
        const message = typeof body.message === "string" ? body.message : null;
        return json(await db.addFeedback(str(body.restaurant), str(body.voter), str(body.kind), message));
      }
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : "bad request" }, 400);
    }

    return json({ error: "not found" }, 404);
  },
};
