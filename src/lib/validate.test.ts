import { describe, expect, it } from "vitest";
import { parsePatch, parseTripInput } from "./validate";

const validBody = {
  direction: "north_to_south",
  pickupHubs: ["bariloche"],
  dropoffHubs: ["el-calafate"],
  startDate: "2027-01-15",
  endDate: "2027-01-25",
  flexibility: "flex12",
  transmission: "any",
  carClass: "any",
  names: "נועה ויונתן",
  partySize: 2,
  whatsapp: "0501110001",
};

describe("trip validation", () => {
  it("accepts a complete trip with a valid direction", () => {
    const parsed = parseTripInput(validBody);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.data.direction).toBe("north_to_south");
  });

  it("rejects a missing direction", () => {
    const { direction: _direction, ...body } = validBody;
    void _direction;
    const parsed = parseTripInput(body);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toMatch(/direction/i);
  });

  it("rejects an invalid direction", () => {
    const parsed = parseTripInput({ ...validBody, direction: "east_to_west" });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toMatch(/direction/i);
  });

  it("allows a status-only patch without direction", () => {
    const parsed = parsePatch({ status: "matched" });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.data).toEqual({ status: "matched" });
  });

  it("requires direction when a patch updates trip details", () => {
    const { direction: _direction, ...body } = validBody;
    void _direction;
    const parsed = parsePatch(body);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toMatch(/direction/i);
  });

  it("defaults country scope and insurance when omitted", () => {
    const parsed = parseTripInput(validBody);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.countryScope).toBe("both");
      expect(parsed.data.insurancePreference).toBe("flexible");
      expect(parsed.data.depositPref).toBe("discuss");
    }
  });

  it("accepts all Patagonia hubs and new car classes", () => {
    const parsed = parseTripInput({
      ...validBody,
      pickupHubs: [
        "pucon",
        "villa-la-angostura",
        "bariloche",
        "puerto-montt",
        "coyhaique",
        "balmaceda",
        "el-chalten",
        "el-calafate",
        "puerto-natales",
        "punta-arenas",
        "ushuaia",
      ],
      dropoffHubs: ["ushuaia"],
      carClass: "campervan",
      insurancePreference: "full",
      countryScope: "both",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.pickupHubs).toHaveLength(11);
      expect(parsed.data.carClass).toBe("campervan");
      expect(parsed.data.insurancePreference).toBe("full");
    }
  });

  it("filters hubs that do not match chile_only and forces cross-border off", () => {
    const parsed = parseTripInput({
      ...validBody,
      countryScope: "chile_only",
      pickupHubs: ["puerto-montt", "bariloche"],
      dropoffHubs: ["balmaceda", "el-calafate"],
      crossBorder: true,
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.pickupHubs).toEqual(["puerto-montt"]);
      expect(parsed.data.dropoffHubs).toEqual(["balmaceda"]);
      expect(parsed.data.crossBorder).toBe(false);
    }
  });

  it("rejects an invalid country scope or insurance preference", () => {
    expect(parseTripInput({ ...validBody, countryScope: "peru_only" }).ok).toBe(false);
    expect(parseTripInput({ ...validBody, insurancePreference: "none" }).ok).toBe(false);
  });

  it("accepts seven_seater as a car class", () => {
    const parsed = parseTripInput({ ...validBody, carClass: "seven_seater" });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.data.carClass).toBe("seven_seater");
  });
});
