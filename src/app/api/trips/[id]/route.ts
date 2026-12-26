import { dbMode, deleteTrip, getTrip, toPublicTrip, updateTrip } from "@/lib/db";
import { dbUnavailable, json, readEditToken, readJson } from "@/lib/http";
import { parsePatch } from "@/lib/validate";

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return json({ error: "not_found" }, 404);
    return json({ trip: toPublicTrip(trip) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return json({ error: "not_found" }, 404);
    const body = (await readJson(request)) as Record<string, unknown>;
    const token = readEditToken(request, body);
    if (!token || token !== trip.editToken) return json({ error: "unauthorized" }, 401);
    const parsed = parsePatch(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const updated = await updateTrip(id, parsed.data);
    if (!updated) return json({ error: "not_found" }, 404);
    return json({ trip: toPublicTrip(updated) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}

export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const { id } = await ctx.params;
    const trip = await getTrip(id);
    if (!trip) return json({ error: "not_found" }, 404);
    let body: Record<string, unknown> = {};
    try {
      body = (await readJson(request)) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const token = readEditToken(request, body);
    if (!token || token !== trip.editToken) return json({ error: "unauthorized" }, 401);
    await deleteTrip(id);
    return json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}
