import { SEED_TRIPS } from "./seeds";
import type { TripRecord, TripStatus } from "./types";

type MemoryState = {
  trips: Map<string, TripRecord>;
  seeded: boolean;
};

const globalStore = globalThis as unknown as { carRelayMemory?: MemoryState };

function state(): MemoryState {
  if (!globalStore.carRelayMemory) {
    globalStore.carRelayMemory = { trips: new Map(), seeded: false };
  }
  return globalStore.carRelayMemory;
}

export function memoryResetForTests(): void {
  globalStore.carRelayMemory = { trips: new Map(), seeded: false };
}

export async function memoryEnsureReady(): Promise<void> {
  const db = state();
  if (db.seeded) return;
  for (const trip of SEED_TRIPS) {
    db.trips.set(trip.id, { ...trip });
  }
  db.seeded = true;
}

export async function memoryListTrips(): Promise<TripRecord[]> {
  await memoryEnsureReady();
  return [...state().trips.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function memoryGetTrip(id: string): Promise<TripRecord | null> {
  await memoryEnsureReady();
  return state().trips.get(id) ?? null;
}

export async function memoryGetTripByToken(token: string): Promise<TripRecord | null> {
  await memoryEnsureReady();
  return [...state().trips.values()].find((trip) => trip.editToken === token) ?? null;
}

export async function memoryInsertTrip(trip: TripRecord): Promise<TripRecord> {
  await memoryEnsureReady();
  state().trips.set(trip.id, trip);
  return trip;
}

export async function memoryUpdateTrip(
  id: string,
  patch: Partial<TripRecord>,
): Promise<TripRecord | null> {
  await memoryEnsureReady();
  const current = state().trips.get(id);
  if (!current) return null;
  const next = { ...current, ...patch, id: current.id, editToken: current.editToken };
  state().trips.set(id, next);
  return next;
}

export async function memoryDeleteTrip(id: string): Promise<boolean> {
  await memoryEnsureReady();
  return state().trips.delete(id);
}

export async function memoryDeleteSeeds(): Promise<number> {
  await memoryEnsureReady();
  let count = 0;
  for (const [id, trip] of state().trips) {
    if (trip.isSeed) {
      state().trips.delete(id);
      count += 1;
    }
  }
  return count;
}

export async function memorySetStatus(id: string, status: TripStatus): Promise<TripRecord | null> {
  return memoryUpdateTrip(id, { status, updatedAt: new Date().toISOString() });
}
