import { describe, expect, it } from "vitest";
import {
  addDays,
  combinedFlexibilityDays,
  datesFitHandoff,
  daysBetween,
  endDateFromLength,
  flexibilityDays,
  isIsoDate,
  tripLengthDays,
} from "./dates";

describe("date helpers", () => {
  it("validates ISO dates", () => {
    expect(isIsoDate("2027-01-10")).toBe(true);
    expect(isIsoDate("2027-13-01")).toBe(false);
    expect(isIsoDate("10-01-2027")).toBe(false);
  });

  it("adds days across month boundaries", () => {
    expect(addDays("2027-01-30", 3)).toBe("2027-02-02");
  });

  it("computes trip length inclusively and the matching end date", () => {
    expect(tripLengthDays("2027-01-10", "2027-01-20")).toBe(11);
    expect(endDateFromLength("2027-01-10", 11)).toBe("2027-01-20");
    expect(daysBetween("2027-01-10", "2027-01-20")).toBe(10);
  });

  it("maps flexibility windows to day counts", () => {
    expect(flexibilityDays("exact")).toBe(0);
    expect(flexibilityDays("flex12")).toBe(2);
    expect(flexibilityDays("flex35")).toBe(5);
    expect(flexibilityDays("open")).toBe(10);
    expect(combinedFlexibilityDays("exact", "flex12")).toBe(2);
    expect(combinedFlexibilityDays("flex35", "open")).toBe(15);
  });

  it("accepts a handoff inside the combined flexibility window", () => {
    expect(datesFitHandoff("2027-01-20", "2027-01-22", "flex12", "exact")).toEqual({
      fits: true,
      gapDays: 2,
      combinedFlexDays: 2,
    });
    expect(datesFitHandoff("2027-01-20", "2027-01-23", "flex12", "exact").fits).toBe(false);
    expect(datesFitHandoff("2027-01-20", "2027-01-20", "exact", "exact").fits).toBe(true);
    expect(datesFitHandoff("2027-02-01", "2027-02-08", "open", "exact").fits).toBe(true);
    expect(datesFitHandoff("2027-02-01", "2027-02-12", "open", "exact").fits).toBe(false);
  });
});
