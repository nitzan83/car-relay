import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import {
  memoryDeleteSeeds,
  memoryDeleteTrip,
  memoryGetTrip,
  memoryGetTripByToken,
  memoryInsertTrip,
  memoryListTrips,
  memoryUpdateTrip,
} from "./memory-db";
import { inferCountryScope, inferDirection, isCountryScope, isDirection } from "./hubs";
import { SEED_TRIPS } from "./seeds";
import type {
  CarClass,
  CountryScope,
  DepositPref,
  Direction,
  Flexibility,
  InsurancePreference,
  PublicTrip,
  Transmission,
  TripInput,
  TripRecord,
  TripStatus,
} from "./types";

type Sql = NeonQueryFunction<false, false>;

const globalDb = globalThis as unknown as {
  carRelaySql?: Sql;
  carRelayReady?: Promise<void>;
};

export function usingMemoryDb(): boolean {
  return process.env.USE_MEMORY_DB === "true";
}

export function dbMode(): "memory" | "neon" | "unconfigured" {
  if (usingMemoryDb()) return "memory";
  if (process.env.DATABASE_URL) return "neon";
  return "unconfigured";
}

export function getDb(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalDb.carRelaySql) {
    globalDb.carRelaySql = neon(url);
  }
  return globalDb.carRelaySql;
}

function getSql(): Sql {
  return getDb();
}

function asIsoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function asIsoTime(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      return value
        .replace(/^{|}$/g, "")
        .split(",")
        .map((item) => item.replace(/^"|"$/g, "").trim())
        .filter(Boolean);
    }
  }
  return [];
}

function rowDirection(row: Record<string, unknown>, pickupHubs: string[], dropoffHubs: string[]): Direction {
  if (isDirection(row.direction)) return row.direction;
  return inferDirection(pickupHubs, dropoffHubs);
}

function rowCountryScope(
  row: Record<string, unknown>,
  pickupHubs: string[],
  dropoffHubs: string[],
): CountryScope {
  if (isCountryScope(row.country_scope)) return row.country_scope;
  return inferCountryScope(pickupHubs, dropoffHubs);
}

function rowInsurance(value: unknown): InsurancePreference {
  if (value === "full" || value === "gravel_windshield" || value === "basic_card" || value === "flexible") {
    return value;
  }
  return "flexible";
}

function rowToTrip(row: Record<string, unknown>): TripRecord {
  const pickupHubs = asStringArray(row.pickup_hubs);
  const dropoffHubs = asStringArray(row.dropoff_hubs);
  const countryScope = rowCountryScope(row, pickupHubs, dropoffHubs);
  return {
    id: String(row.id),
    direction: rowDirection(row, pickupHubs, dropoffHubs),
    countryScope,
    pickupHubs,
    dropoffHubs,
    startDate: asIsoDate(row.start_date),
    endDate: asIsoDate(row.end_date),
    tripLengthDays: Number(row.trip_length_days),
    flexibility: row.flexibility as Flexibility,
    transmission: row.transmission as Transmission,
    carClass: row.car_class as CarClass,
    crossBorder: countryScope === "both" ? Boolean(row.cross_border) : false,
    targetUsd: row.target_usd == null ? null : Number(row.target_usd),
    maxUsd: row.max_usd == null ? null : Number(row.max_usd),
    names: String(row.names),
    partySize: Number(row.party_size),
    driverAges: String(row.driver_ages ?? ""),
    languages: asStringArray(row.languages),
    depositPref: (row.deposit_pref as DepositPref) || "discuss",
    insurancePreference: rowInsurance(row.insurance_preference),
    notes: String(row.notes ?? ""),
    whatsapp: String(row.whatsapp ?? ""),
    telegram: row.telegram ? String(row.telegram) : null,
    email: row.email ? String(row.email) : null,
    status: row.status as TripStatus,
    isSeed: Boolean(row.is_seed),
    editToken: String(row.edit_token),
    createdAt: asIsoTime(row.created_at),
    updatedAt: asIsoTime(row.updated_at),
  };
}

export function toPublicTrip(trip: TripRecord): PublicTrip {
  const { editToken: _token, ...publicTrip } = trip;
  void _token;
  return publicTrip;
}

async function bootstrapNeon(): Promise<void> {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      direction TEXT NOT NULL DEFAULT 'north_to_south',
      country_scope TEXT NOT NULL DEFAULT 'both',
      pickup_hubs TEXT[] NOT NULL,
      dropoff_hubs TEXT[] NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      trip_length_days INTEGER NOT NULL,
      flexibility TEXT NOT NULL,
      transmission TEXT NOT NULL,
      car_class TEXT NOT NULL,
      cross_border BOOLEAN NOT NULL DEFAULT FALSE,
      target_usd INTEGER,
      max_usd INTEGER,
      names TEXT NOT NULL,
      party_size INTEGER NOT NULL,
      driver_ages TEXT,
      languages TEXT[] NOT NULL DEFAULT '{}',
      deposit_pref TEXT,
      insurance_preference TEXT NOT NULL DEFAULT 'flexible',
      notes TEXT,
      whatsapp TEXT,
      telegram TEXT,
      email TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      is_seed BOOLEAN NOT NULL DEFAULT FALSE,
      edit_token TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `;
  await sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS direction TEXT`;
  await sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS country_scope TEXT NOT NULL DEFAULT 'both'`;
  await sql`ALTER TABLE trips ADD COLUMN IF NOT EXISTS insurance_preference TEXT NOT NULL DEFAULT 'flexible'`;

  const missingDirection = await sql`
    SELECT id, pickup_hubs, dropoff_hubs, direction
    FROM trips
    WHERE direction IS NULL
       OR direction NOT IN ('north_to_south', 'south_to_north')
  `;
  for (const row of missingDirection) {
    const record = row as Record<string, unknown>;
    const direction = inferDirection(asStringArray(record.pickup_hubs), asStringArray(record.dropoff_hubs));
    await sql`UPDATE trips SET direction = ${direction} WHERE id = ${String(record.id)}`;
  }

  for (const trip of SEED_TRIPS) {
    await sql`
      UPDATE trips
      SET direction = ${trip.direction}
      WHERE id = ${trip.id} AND is_seed = TRUE
    `;
  }

  await sql`UPDATE trips SET direction = 'north_to_south' WHERE direction IS NULL`;
  await sql`ALTER TABLE trips ALTER COLUMN direction SET DEFAULT 'north_to_south'`;
  await sql`ALTER TABLE trips ALTER COLUMN direction SET NOT NULL`;

  await sql`
    UPDATE trips
    SET country_scope = 'both'
    WHERE country_scope IS NULL
       OR country_scope NOT IN ('both', 'chile_only', 'argentina_only')
  `;
  await sql`ALTER TABLE trips ALTER COLUMN country_scope SET DEFAULT 'both'`;
  await sql`ALTER TABLE trips ALTER COLUMN country_scope SET NOT NULL`;

  await sql`
    UPDATE trips
    SET insurance_preference = 'flexible'
    WHERE insurance_preference IS NULL
       OR insurance_preference NOT IN ('full', 'gravel_windshield', 'basic_card', 'flexible')
  `;
  await sql`ALTER TABLE trips ALTER COLUMN insurance_preference SET DEFAULT 'flexible'`;
  await sql`ALTER TABLE trips ALTER COLUMN insurance_preference SET NOT NULL`;

  for (const trip of SEED_TRIPS) {
    await sql`
      UPDATE trips
      SET
        country_scope = ${trip.countryScope},
        insurance_preference = ${trip.insurancePreference},
        cross_border = ${trip.crossBorder},
        telegram = ${trip.telegram},
        email = ${trip.email},
        notes = ${trip.notes}
      WHERE id = ${trip.id} AND is_seed = TRUE
    `;
  }

  const seeded = await sql`SELECT value FROM app_meta WHERE key = 'seeded_v1'`;
  if (seeded.length > 0) return;

  for (const trip of SEED_TRIPS) {
    await sql`
      INSERT INTO trips (
        id, direction, country_scope, pickup_hubs, dropoff_hubs, start_date, end_date, trip_length_days,
        flexibility, transmission, car_class, cross_border, target_usd, max_usd,
        names, party_size, driver_ages, languages, deposit_pref, insurance_preference, notes, whatsapp,
        telegram, email, status, is_seed, edit_token, created_at, updated_at
      ) VALUES (
        ${trip.id}, ${trip.direction}, ${trip.countryScope}, ${trip.pickupHubs}, ${trip.dropoffHubs}, ${trip.startDate}, ${trip.endDate},
        ${trip.tripLengthDays}, ${trip.flexibility}, ${trip.transmission}, ${trip.carClass},
        ${trip.crossBorder}, ${trip.targetUsd}, ${trip.maxUsd}, ${trip.names}, ${trip.partySize},
        ${trip.driverAges}, ${trip.languages}, ${trip.depositPref}, ${trip.insurancePreference}, ${trip.notes}, ${trip.whatsapp},
        ${trip.telegram}, ${trip.email}, ${trip.status}, ${trip.isSeed}, ${trip.editToken},
        ${trip.createdAt}, ${trip.updatedAt}
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }

  await sql`
    INSERT INTO app_meta (key, value)
    VALUES ('seeded_v1', 'true')
    ON CONFLICT (key) DO NOTHING
  `;
}

export async function ensureDb(): Promise<void> {
  if (usingMemoryDb()) return;
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalDb.carRelayReady) {
    globalDb.carRelayReady = bootstrapNeon().catch((error) => {
      globalDb.carRelayReady = undefined;
      throw error;
    });
  }
  await globalDb.carRelayReady;
}

export async function listTrips(): Promise<TripRecord[]> {
  if (usingMemoryDb()) return memoryListTrips();
  await ensureDb();
  const sql = getSql();
  const rows = await sql`SELECT * FROM trips ORDER BY created_at DESC`;
  return rows.map((row) => rowToTrip(row as Record<string, unknown>));
}

export async function getTrip(id: string): Promise<TripRecord | null> {
  if (usingMemoryDb()) return memoryGetTrip(id);
  await ensureDb();
  const sql = getSql();
  const rows = await sql`SELECT * FROM trips WHERE id = ${id} LIMIT 1`;
  return rows[0] ? rowToTrip(rows[0] as Record<string, unknown>) : null;
}

export async function getTripByToken(token: string): Promise<TripRecord | null> {
  if (usingMemoryDb()) return memoryGetTripByToken(token);
  await ensureDb();
  const sql = getSql();
  const rows = await sql`SELECT * FROM trips WHERE edit_token = ${token} LIMIT 1`;
  return rows[0] ? rowToTrip(rows[0] as Record<string, unknown>) : null;
}

export async function insertTrip(trip: TripRecord): Promise<TripRecord> {
  if (usingMemoryDb()) return memoryInsertTrip(trip);
  await ensureDb();
  const sql = getSql();
  await sql`
    INSERT INTO trips (
      id, direction, country_scope, pickup_hubs, dropoff_hubs, start_date, end_date, trip_length_days,
      flexibility, transmission, car_class, cross_border, target_usd, max_usd,
      names, party_size, driver_ages, languages, deposit_pref, insurance_preference, notes, whatsapp,
      telegram, email, status, is_seed, edit_token, created_at, updated_at
    ) VALUES (
      ${trip.id}, ${trip.direction}, ${trip.countryScope}, ${trip.pickupHubs}, ${trip.dropoffHubs}, ${trip.startDate}, ${trip.endDate},
      ${trip.tripLengthDays}, ${trip.flexibility}, ${trip.transmission}, ${trip.carClass},
      ${trip.crossBorder}, ${trip.targetUsd}, ${trip.maxUsd}, ${trip.names}, ${trip.partySize},
      ${trip.driverAges}, ${trip.languages}, ${trip.depositPref}, ${trip.insurancePreference}, ${trip.notes}, ${trip.whatsapp},
      ${trip.telegram}, ${trip.email}, ${trip.status}, ${trip.isSeed}, ${trip.editToken},
      ${trip.createdAt}, ${trip.updatedAt}
    )
  `;
  return trip;
}

export async function updateTrip(
  id: string,
  patch: Partial<TripInput> & { status?: TripStatus },
): Promise<TripRecord | null> {
  const current = await getTrip(id);
  if (!current) return null;
  const next: TripRecord = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  if (usingMemoryDb()) return memoryUpdateTrip(id, next);
  await ensureDb();
  const sql = getSql();
  await sql`
    UPDATE trips SET
      direction = ${next.direction},
      country_scope = ${next.countryScope},
      pickup_hubs = ${next.pickupHubs},
      dropoff_hubs = ${next.dropoffHubs},
      start_date = ${next.startDate},
      end_date = ${next.endDate},
      trip_length_days = ${next.tripLengthDays},
      flexibility = ${next.flexibility},
      transmission = ${next.transmission},
      car_class = ${next.carClass},
      cross_border = ${next.crossBorder},
      target_usd = ${next.targetUsd},
      max_usd = ${next.maxUsd},
      names = ${next.names},
      party_size = ${next.partySize},
      driver_ages = ${next.driverAges},
      languages = ${next.languages},
      deposit_pref = ${next.depositPref},
      insurance_preference = ${next.insurancePreference},
      notes = ${next.notes},
      whatsapp = ${next.whatsapp},
      telegram = ${next.telegram},
      email = ${next.email},
      status = ${next.status},
      updated_at = ${next.updatedAt}
    WHERE id = ${id}
  `;
  return next;
}

export async function deleteTrip(id: string): Promise<boolean> {
  if (usingMemoryDb()) return memoryDeleteTrip(id);
  await ensureDb();
  const sql = getSql();
  const rows = await sql`DELETE FROM trips WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export async function deleteSeedTrips(): Promise<number> {
  if (usingMemoryDb()) return memoryDeleteSeeds();
  await ensureDb();
  const sql = getSql();
  const rows = await sql`DELETE FROM trips WHERE is_seed = TRUE RETURNING id`;
  return rows.length;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function newEditToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}
