import { dbMode } from "./db";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function dbUnavailable(): Response {
  return json(
    {
      error: "database_unconfigured",
      message: "Set DATABASE_URL or USE_MEMORY_DB=true",
      db: dbMode(),
    },
    503,
  );
}

export function readEditToken(request: Request, body?: Record<string, unknown>): string | null {
  const header = request.headers.get("x-edit-token")?.trim();
  if (header) return header;
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  if (body && typeof body.editToken === "string" && body.editToken.trim()) {
    return body.editToken.trim();
  }
  return null;
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 20_000) {
    throw new Error("payload_too_large");
  }
  if (!text) return {};
  return JSON.parse(text) as unknown;
}
