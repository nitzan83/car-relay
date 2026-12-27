import { isIsoDate, tripLengthDays } from "./dates";
import {
  filterHubsForScope,
  hubAllowedInScope,
  isCountryScope,
  isCustomHub,
  hubById,
  isDirection,
} from "./hubs";
import { isPlausiblePhone } from "./whatsapp";
import type {
  CarClass,
  CountryScope,
  DepositPref,
  Direction,
  Flexibility,
  InsurancePreference,
  Transmission,
  TripInput,
  TripStatus,
} from "./types";

const FLEX: Flexibility[] = ["exact", "flex12", "flex35", "open"];
const TRANS: Transmission[] = ["automatic", "manual", "any"];
const CLASS: CarClass[] = ["4x4", "suv", "seven_seater", "campervan", "any"];
const DEPOSIT: DepositPref[] = ["split", "one_pays", "discuss"];
const INSURANCE: InsurancePreference[] = ["full", "gravel_windshield", "basic_card", "flexible"];
const STATUS: TripStatus[] = ["open", "matched", "closed"];
const MAX_HUBS = 16;

function asString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function asStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function asInt(value: unknown): number | null {
  if (value == null || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.round(num);
}

function validHub(id: string): boolean {
  if (hubById(id)) return true;
  if (!isCustomHub(id)) return false;
  const name = id.slice("custom:".length).trim();
  return name.length >= 2 && name.length <= 60;
}

export function parseTripInput(body: unknown): { ok: true; data: TripInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid body" };
  const raw = body as Record<string, unknown>;
  const direction = isDirection(raw.direction) ? (raw.direction as Direction) : null;
  const countryScope: CountryScope = isCountryScope(raw.countryScope) ? raw.countryScope : "both";
  const pickupHubs = filterHubsForScope(
    asStringArray(raw.pickupHubs, MAX_HUBS, 80).filter(validHub),
    countryScope,
  );
  const dropoffHubs = filterHubsForScope(
    asStringArray(raw.dropoffHubs, MAX_HUBS, 80).filter(validHub),
    countryScope,
  );
  const startDate = asString(raw.startDate, 10);
  const endDate = asString(raw.endDate, 10);
  const flexibility = FLEX.includes(raw.flexibility as Flexibility)
    ? (raw.flexibility as Flexibility)
    : null;
  const transmission = TRANS.includes(raw.transmission as Transmission)
    ? (raw.transmission as Transmission)
    : null;
  const carClass = CLASS.includes(raw.carClass as CarClass) ? (raw.carClass as CarClass) : null;
  const depositPref = DEPOSIT.includes(raw.depositPref as DepositPref)
    ? (raw.depositPref as DepositPref)
    : "discuss";
  const insurancePreference = INSURANCE.includes(raw.insurancePreference as InsurancePreference)
    ? (raw.insurancePreference as InsurancePreference)
    : "flexible";
  const names = asString(raw.names, 80);
  const partySize = asInt(raw.partySize) ?? 0;
  const whatsapp = asString(raw.whatsapp, 32);
  const languages = asStringArray(raw.languages, 8, 24);

  if (!direction) {
    return { ok: false, error: "Trip direction is required" };
  }
  if (raw.countryScope !== undefined && !isCountryScope(raw.countryScope)) {
    return { ok: false, error: "Invalid country scope" };
  }
  if (raw.insurancePreference !== undefined && !INSURANCE.includes(raw.insurancePreference as InsurancePreference)) {
    return { ok: false, error: "Invalid insurance preference" };
  }
  if (pickupHubs.length === 0 || dropoffHubs.length === 0) {
    return { ok: false, error: "Pickup and drop-off hubs are required" };
  }
  if (
    [...pickupHubs, ...dropoffHubs].some((id) => !hubAllowedInScope(id, countryScope))
  ) {
    return { ok: false, error: "Hubs must match the selected country scope" };
  }
  if (!isIsoDate(startDate) || !isIsoDate(endDate) || endDate < startDate) {
    return { ok: false, error: "Valid start and end dates are required" };
  }
  if (!flexibility || !transmission || !carClass) {
    return { ok: false, error: "Flexibility, transmission, and car class are required" };
  }
  if (!names || partySize < 1 || partySize > 12) {
    return { ok: false, error: "Names and party size are required" };
  }
  if (!isPlausiblePhone(whatsapp)) {
    return { ok: false, error: "A valid WhatsApp phone is required" };
  }

  const length = tripLengthDays(startDate, endDate);
  if (length < 1 || length > 60) {
    return { ok: false, error: "Trip length must be between 1 and 60 days" };
  }

  const telegram = asString(raw.telegram, 32) || null;
  const email = asString(raw.email, 120) || null;
  const crossBorder = countryScope === "both" ? Boolean(raw.crossBorder) : false;

  return {
    ok: true,
    data: {
      direction,
      countryScope,
      pickupHubs,
      dropoffHubs,
      startDate,
      endDate,
      tripLengthDays: length,
      flexibility,
      transmission,
      carClass,
      crossBorder,
      targetUsd: asInt(raw.targetUsd),
      maxUsd: asInt(raw.maxUsd),
      names,
      partySize,
      driverAges: asString(raw.driverAges, 40),
      languages: languages.length ? languages : ["עברית"],
      depositPref,
      insurancePreference,
      notes: asString(raw.notes, 800),
      whatsapp,
      telegram,
      email,
    },
  };
}

export function parseStatus(value: unknown): TripStatus | null {
  return STATUS.includes(value as TripStatus) ? (value as TripStatus) : null;
}

export function parsePatch(body: unknown): {
  ok: true;
  data: Partial<TripInput> & { status?: TripStatus };
} | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid body" };
  const raw = body as Record<string, unknown>;
  const status = raw.status === undefined ? undefined : parseStatus(raw.status);
  if (raw.status !== undefined && !status) return { ok: false, error: "Invalid status" };

  const keys = [
    "direction",
    "countryScope",
    "pickupHubs",
    "dropoffHubs",
    "startDate",
    "endDate",
    "flexibility",
    "transmission",
    "carClass",
    "insurancePreference",
    "names",
    "partySize",
    "whatsapp",
  ];
  const touchesTrip = keys.some((key) => raw[key] !== undefined);
  if (!touchesTrip) {
    return { ok: true, data: status ? { status } : {} };
  }

  const parsed = parseTripInput(body);
  if (!parsed.ok) return parsed;
  return { ok: true, data: { ...parsed.data, ...(status ? { status } : {}) } };
}
