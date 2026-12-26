import { dbMode, deleteSeedTrips } from "@/lib/db";
import { dbUnavailable, json } from "@/lib/http";

export async function DELETE() {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const deleted = await deleteSeedTrips();
    return json({ deleted });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}
