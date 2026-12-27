import { describe, expect, it } from "vitest";
import { findActiveRelays, findMatchesForTrip, evaluateRelay } from "./matching";
import { SEED_TRIPS } from "./seeds";
import type { PublicTrip } from "./types";

function trip(overrides: Partial<PublicTrip> & Pick<PublicTrip, "id">): PublicTrip {
  return {
    direction: "north_to_south",
    countryScope: "both",
    pickupHubs: ["bariloche"],
    dropoffHubs: ["el-calafate"],
    startDate: "2027-01-10",
    endDate: "2027-01-20",
    tripLengthDays: 11,
    flexibility: "flex12",
    transmission: "automatic",
    carClass: "suv",
    crossBorder: true,
    targetUsd: 900,
    maxUsd: 1200,
    names: "A",
    partySize: 2,
    driverAges: "30",
    languages: ["עברית"],
    depositPref: "split",
    insurancePreference: "flexible",
    notes: "",
    whatsapp: "972501110001",
    telegram: null,
    email: null,
    status: "open",
    isSeed: false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("matching engine", () => {
  it("pairs opposite-direction trips that share a handoff city and dates", () => {
    const south = trip({ id: "south" });
    const north = trip({
      id: "north",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-19",
      endDate: "2027-01-29",
      names: "B",
    });
    const match = evaluateRelay(south, north);
    expect(match).not.toBeNull();
    expect(match?.tripA.id).toBe("south");
    expect(match?.tripB.id).toBe("north");
    expect(match?.breakdown.handoffHubs).toContain("el-calafate");
    expect(match?.breakdown.fullLoop).toBe(true);
    expect(match?.score).toBeGreaterThanOrEqual(70);
    expect(match?.breakdown.dateGapDays).toBe(1);
  });

  it("does not pair trips heading the same direction", () => {
    const a = trip({ id: "a" });
    const b = trip({ id: "b", startDate: "2027-01-18", endDate: "2027-01-28" });
    expect(evaluateRelay(a, b)).toBeNull();
  });

  it("does not pair same-direction trips even when a handoff city overlaps", () => {
    const a = trip({ id: "a", direction: "north_to_south" });
    const b = trip({
      id: "b",
      direction: "north_to_south",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["ushuaia"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
    });
    expect(evaluateRelay(a, b)).toBeNull();
  });

  it("pairs opposite-direction trips when directions differ", () => {
    const southbound = trip({ id: "southbound", direction: "north_to_south" });
    const northbound = trip({
      id: "northbound",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
    });
    expect(evaluateRelay(southbound, northbound)).not.toBeNull();
  });

  it("rejects a handoff outside combined flexibility", () => {
    const a = trip({ id: "a", flexibility: "exact" });
    const b = trip({
      id: "b",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-25",
      endDate: "2027-02-04",
      flexibility: "exact",
    });
    expect(evaluateRelay(a, b)).toBeNull();
  });

  it("accepts a 2-day gap when combined flexibility allows it", () => {
    const a = trip({ id: "a", flexibility: "flex12" });
    const b = trip({
      id: "b",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-22",
      endDate: "2027-02-01",
      flexibility: "exact",
    });
    const match = evaluateRelay(a, b);
    expect(match?.breakdown.dateGapDays).toBe(2);
    expect(match?.breakdown.combinedFlexDays).toBe(2);
  });

  it("ignores closed or matched listings", () => {
    const a = trip({ id: "a" });
    const b = trip({
      id: "b",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      status: "closed",
    });
    expect(evaluateRelay(a, b)).toBeNull();
  });

  it("lowers the score when transmission or class conflict, without dropping the pair", () => {
    const a = trip({ id: "a", transmission: "automatic", carClass: "4x4" });
    const good = trip({
      id: "good",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
    });
    const clash = trip({
      id: "clash",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      transmission: "manual",
      carClass: "suv",
      crossBorder: false,
    });
    const goodScore = evaluateRelay(a, good)!.score;
    const clashMatch = evaluateRelay(a, clash)!;
    expect(clashMatch.breakdown.transmissionCompatible).toBe(false);
    expect(clashMatch.breakdown.classCompatible).toBe(false);
    expect(clashMatch.score).toBeLessThan(goodScore);
  });

  it("finds at least four opposite-direction relays in the seed board", () => {
    const relays = findActiveRelays(SEED_TRIPS);
    expect(relays.length).toBeGreaterThanOrEqual(4);
    const ids = relays.map((relay) => [relay.tripA.id, relay.tripB.id].sort().join(":"));
    expect(ids).toEqual(expect.arrayContaining(["seed-1:seed-2", "seed-3:seed-4", "seed-5:seed-6"]));
    expect(ids).not.toContain("seed-1:seed-5");
    expect(findMatchesForTrip(SEED_TRIPS[0], SEED_TRIPS).length).toBeGreaterThanOrEqual(1);
    for (const relay of relays) {
      expect(relay.tripA.direction).not.toBe(relay.tripB.direction);
    }
  });

  it("does not pair Chile-only trips with Argentina-only trips", () => {
    const chile = trip({
      id: "chile",
      countryScope: "chile_only",
      pickupHubs: ["puerto-montt"],
      dropoffHubs: ["balmaceda"],
      crossBorder: false,
    });
    const argentina = trip({
      id: "argentina",
      direction: "south_to_north",
      countryScope: "argentina_only",
      pickupHubs: ["balmaceda"],
      dropoffHubs: ["puerto-montt"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      crossBorder: false,
    });
    expect(evaluateRelay(chile, argentina)).toBeNull();
  });

  it("lets a both-country trip match Chile-only or Argentina-only when hubs overlap", () => {
    const both = trip({
      id: "both",
      countryScope: "both",
      pickupHubs: ["puerto-montt"],
      dropoffHubs: ["balmaceda"],
    });
    const chile = trip({
      id: "chile",
      direction: "south_to_north",
      countryScope: "chile_only",
      pickupHubs: ["balmaceda"],
      dropoffHubs: ["puerto-montt"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      crossBorder: false,
    });
    expect(evaluateRelay(both, chile)).not.toBeNull();
  });

  it("treats matching car classes as compatible and any as a wildcard", () => {
    const seven = trip({ id: "seven", carClass: "seven_seater" });
    const sevenMatch = trip({
      id: "seven-b",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      carClass: "seven_seater",
    });
    const camper = trip({
      id: "camper",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      carClass: "campervan",
    });
    const anyCar = trip({
      id: "any-car",
      direction: "south_to_north",
      pickupHubs: ["el-calafate"],
      dropoffHubs: ["bariloche"],
      startDate: "2027-01-20",
      endDate: "2027-01-30",
      carClass: "any",
    });
    const exact = evaluateRelay(seven, sevenMatch)!;
    const clash = evaluateRelay(seven, camper)!;
    const wildcard = evaluateRelay(seven, anyCar)!;
    expect(exact.breakdown.classCompatible).toBe(true);
    expect(clash.breakdown.classCompatible).toBe(false);
    expect(wildcard.breakdown.classCompatible).toBe(true);
    expect(clash.score).toBeLessThan(exact.score);
  });

  it("never includes edit tokens on public match payloads", () => {
    const relays = findActiveRelays(SEED_TRIPS);
    for (const relay of relays) {
      expect("editToken" in relay.tripA).toBe(false);
      expect("editToken" in relay.tripB).toBe(false);
    }
  });
});
