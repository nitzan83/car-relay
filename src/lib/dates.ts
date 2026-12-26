import type { Flexibility } from "./types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = parseIsoDate(value);
  return toIsoDate(date) === value;
}

export function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime();
  const to = parseIsoDate(toIso).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function absDaysBetween(a: string, b: string): number {
  return Math.abs(daysBetween(a, b));
}

/** Inclusive trip length: 10 Jan → 20 Jan is 11 calendar days on the road. */
export function tripLengthDays(startDate: string, endDate: string): number {
  return daysBetween(startDate, endDate) + 1;
}

export function endDateFromLength(startDate: string, lengthDays: number): string {
  return addDays(startDate, Math.max(1, lengthDays) - 1);
}

export function flexibilityDays(flexibility: Flexibility): number {
  switch (flexibility) {
    case "exact":
      return 0;
    case "flex12":
      return 2;
    case "flex35":
      return 5;
    case "open":
      return 10;
  }
}

export function combinedFlexibilityDays(a: Flexibility, b: Flexibility): number {
  return flexibilityDays(a) + flexibilityDays(b);
}

export function datesFitHandoff(
  dropoffDate: string,
  pickupDate: string,
  dropoffFlex: Flexibility,
  pickupFlex: Flexibility,
): { fits: boolean; gapDays: number; combinedFlexDays: number } {
  const gapDays = absDaysBetween(dropoffDate, pickupDate);
  const combinedFlexDays = combinedFlexibilityDays(dropoffFlex, pickupFlex);
  return {
    fits: gapDays <= combinedFlexDays,
    gapDays,
    combinedFlexDays,
  };
}

export function formatDisplayDate(iso: string, lang: "he" | "en"): string {
  const date = parseIsoDate(iso);
  return new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA <= endB && startB <= endA;
}
