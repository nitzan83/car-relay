import {
  dbMode,
  insertTrip,
  listTrips,
  newEditToken,
  newId,
  toPublicTrip,
} from "@/lib/db";
import { dbUnavailable, json, readJson } from "@/lib/http";
import { findMatchesForTrip } from "@/lib/matching";
import type { TripRecord } from "@/lib/types";
import { parseTripInput } from "@/lib/validate";

export async function GET() {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const trips = await listTrips();
    return json({ trips: trips.map(toPublicTrip) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}

export async function POST(request: Request) {
  if (dbMode() === "unconfigured") return dbUnavailable();
  try {
    const body = await readJson(request);
    const parsed = parseTripInput(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);

    const now = new Date().toISOString();
    const trip: TripRecord = {
      ...parsed.data,
      id: newId(),
      status: "open",
      isSeed: false,
      editToken: newEditToken(),
      createdAt: now,
      updatedAt: now,
    };
    await insertTrip(trip);
    const others = await listTrips();
    const matches = findMatchesForTrip(trip, others);
    return json(
      {
        trip: toPublicTrip(trip),
        editToken: trip.editToken,
        managePath: `/manage/${trip.editToken}`,
        matches,
      },
      201,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "payload_too_large") {
      return json({ error: "Payload too large" }, 413);
    }
    const message = error instanceof Error ? error.message : "db_error";
    return json({ error: message }, 500);
  }
}
