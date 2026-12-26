import { dbMode, getTripByToken } from "@/lib/db";
import { dbUnavailable, json } from "@/lib/http";

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ token: string }> },
) {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const { token } = await ctx.params;
    if (!token || token.length < 8) return json({ error: "not_found" }, 404);
    const trip = await getTripByToken(token);
    if (!trip) return json({ error: "not_found" }, 404);
    return json({
      trip: {
        ...trip,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}
