import { dbMode, ensureDb, listTrips } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET() {
  const db = dbMode();
  if (db === "unconfigured") {
    return json({ ok: false, db, trips: 0 }, 503);
  }
  try {
    await ensureDb();
    const trips = await listTrips();
    return json({ ok: true, db, trips: trips.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ ok: false, db, error: message }, 500);
  }
}
