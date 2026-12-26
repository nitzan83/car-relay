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
});
