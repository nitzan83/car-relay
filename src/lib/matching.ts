import { datesFitHandoff } from "./dates";
import { countryScopesCompatible, estimateSavings, hubsOverlap } from "./hubs";
import type {
  CarClass,
  MatchResult,
  PublicTrip,
  ScoreBreakdown,
  Transmission,
  TripRecord,
} from "./types";

export function toPublicTrip(trip: TripRecord | PublicTrip): PublicTrip {
  const { editToken: _editToken, ...rest } = trip as TripRecord;
  void _editToken;
  return rest;
}

function classCompatible(a: CarClass, b: CarClass): boolean {
  return a === "any" || b === "any" || a === b;
}

function transmissionCompatible(a: Transmission, b: Transmission): boolean {
  return a === "any" || b === "any" || a === b;
}

function dateScore(gapDays: number, combinedFlexDays: number): number {
  if (combinedFlexDays === 0) return gapDays === 0 ? 30 : 0;
  const ratio = Math.min(1, gapDays / combinedFlexDays);
  return Math.round(30 - ratio * 18);
}

function vehicleScore(a: PublicTrip, b: PublicTrip): {
  score: number;
  classCompatible: boolean;
  transmissionCompatible: boolean;
  crossBorderCompatible: boolean;
} {
  const classOk = classCompatible(a.carClass, b.carClass);
  const transOk = transmissionCompatible(a.transmission, b.transmission);
  const borderOk = a.crossBorder === b.crossBorder;
  let score = 0;
  if (classOk) score += a.carClass === "any" || b.carClass === "any" ? 8 : 10;
  else score += 2;
  if (transOk) score += a.transmission === "any" || b.transmission === "any" ? 6 : 8;
  else score += 1;
  score += borderOk ? 7 : 3;
  return {
    score,
    classCompatible: classOk,
    transmissionCompatible: transOk,
    crossBorderCompatible: borderOk,
  };
}

function budgetScore(a: PublicTrip, b: PublicTrip): {
  score: number;
  fit: ScoreBreakdown["budgetFit"];
} {
  if (a.maxUsd == null && b.maxUsd == null && a.targetUsd == null && b.targetUsd == null) {
    return { score: 10, fit: "unknown" };
  }
  const aTarget = a.targetUsd ?? a.maxUsd;
  const bTarget = b.targetUsd ?? b.maxUsd;
  const aMax = a.maxUsd ?? a.targetUsd;
  const bMax = b.maxUsd ?? b.targetUsd;
  const aFitsB = aTarget == null || bMax == null || aTarget <= bMax;
  const bFitsA = bTarget == null || aMax == null || bTarget <= aMax;
  if (aFitsB && bFitsA) {
    const close =
      aTarget != null &&
      bTarget != null &&
      Math.abs(aTarget - bTarget) <= Math.max(150, 0.25 * Math.max(aTarget, bTarget));
    return { score: close ? 20 : 16, fit: close ? "strong" : "ok" };
  }
  if (aFitsB || bFitsA) return { score: 10, fit: "loose" };
  return { score: 4, fit: "loose" };
}

type Orientation = {
  first: PublicTrip;
  second: PublicTrip;
  handoffHubs: string[];
  gapDays: number;
  combinedFlexDays: number;
};

function orientation(first: PublicTrip, second: PublicTrip): Orientation | null {
  if (first.status !== "open" || second.status !== "open") return null;
  if (first.id === second.id) return null;
  const handoffHubs = hubsOverlap(first.dropoffHubs, second.pickupHubs);
  if (handoffHubs.length === 0) return null;
  const dates = datesFitHandoff(
    first.endDate,
    second.startDate,
    first.flexibility,
    second.flexibility,
  );
  if (!dates.fits) return null;
  return {
    first,
    second,
    handoffHubs,
    gapDays: dates.gapDays,
    combinedFlexDays: dates.combinedFlexDays,
  };
}

export function evaluateRelay(
  tripX: TripRecord | PublicTrip,
  tripY: TripRecord | PublicTrip,
): MatchResult | null {
  const a = toPublicTrip(tripX);
  const b = toPublicTrip(tripY);
  if (a.direction === b.direction) return null;
  if (!countryScopesCompatible(a.countryScope ?? "both", b.countryScope ?? "both")) return null;
  const forward = orientation(a, b);
  const reverse = orientation(b, a);
  if (!forward && !reverse) return null;

  const primary =
    forward && reverse
      ? forward.gapDays <= reverse.gapDays
        ? forward
        : reverse
      : (forward ?? reverse)!;

  const loopHubs = hubsOverlap(primary.second.dropoffHubs, primary.first.pickupHubs);
  const fullLoop = loopHubs.length > 0;

  const dates = dateScore(primary.gapDays, primary.combinedFlexDays);
  const handoffScore = 18 + (fullLoop ? 7 : 0) + Math.min(2, primary.handoffHubs.length - 1);
  const vehicle = vehicleScore(primary.first, primary.second);
  const budget = budgetScore(primary.first, primary.second);
  const score = Math.max(
    0,
    Math.min(100, dates + handoffScore + vehicle.score + budget.score),
  );

  return {
    tripA: primary.first,
    tripB: primary.second,
    score,
    breakdown: {
      dateScore: dates,
      dateGapDays: primary.gapDays,
      combinedFlexDays: primary.combinedFlexDays,
      handoffScore,
      handoffHubs: primary.handoffHubs,
      fullLoop,
      loopHubs,
      vehicleScore: vehicle.score,
      classCompatible: vehicle.classCompatible,
      transmissionCompatible: vehicle.transmissionCompatible,
      crossBorderCompatible: vehicle.crossBorderCompatible,
      budgetScore: budget.score,
      budgetFit: budget.fit,
    },
    estimatedSavingsUsd: estimateSavings(primary.handoffHubs),
  };
}

export function findMatchesForTrip(
  trip: TripRecord | PublicTrip,
  others: Array<TripRecord | PublicTrip>,
): MatchResult[] {
  const matches: MatchResult[] = [];
  for (const other of others) {
    const result = evaluateRelay(trip, other);
    if (result) matches.push(result);
  }
  return matches.sort((a, b) => b.score - a.score);
}

export function findActiveRelays(
  trips: Array<TripRecord | PublicTrip>,
): MatchResult[] {
  const open = trips.map(toPublicTrip).filter((trip) => trip.status === "open");
  const seen = new Set<string>();
  const relays: MatchResult[] = [];
  for (let i = 0; i < open.length; i += 1) {
    for (let j = i + 1; j < open.length; j += 1) {
      const result = evaluateRelay(open[i], open[j]);
      if (!result) continue;
      const key = [result.tripA.id, result.tripB.id].sort().join(":");
      if (seen.has(key)) continue;
      seen.add(key);
      relays.push(result);
    }
  }
  return relays.sort((a, b) => b.score - a.score);
}

export function matchCountForTrip(
  trip: TripRecord | PublicTrip,
  others: Array<TripRecord | PublicTrip>,
): number {
  return findMatchesForTrip(trip, others).length;
}
