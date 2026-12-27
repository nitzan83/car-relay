import { describe, expect, it } from "vitest";
import type { PublicTrip } from "./types";
import {
  buildWhatsAppUrl,
  normalizeWhatsAppDigits,
  relayWhatsAppMessage,
  tripInquiryMessage,
} from "./whatsapp";

const trip: PublicTrip = {
  id: "t1",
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
  names: "נועה ויונתן",
  partySize: 2,
  driverAges: "29, 31",
  languages: ["עברית"],
  depositPref: "split",
  insurancePreference: "flexible",
  notes: "",
  whatsapp: "0501110001",
  telegram: "noa_barilo",
  email: "noa@example.com",
  status: "open",
  isSeed: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("WhatsApp URL builder", () => {
  it("normalizes Israeli local numbers to 972", () => {
    expect(normalizeWhatsAppDigits("050-111-0001")).toBe("972501110001");
    expect(normalizeWhatsAppDigits("+972 50 111 0001")).toBe("972501110001");
  });

  it("builds a wa.me link with encoded prefilled text", () => {
    const url = buildWhatsAppUrl("0501110001", "שלום עולם");
    expect(url.startsWith("https://wa.me/972501110001?text=")).toBe(true);
    expect(url).toContain(encodeURIComponent("שלום עולם"));
  });

  it("writes Hebrew inquiry and relay messages by default language", () => {
    const inquiry = tripInquiryMessage(trip, "he");
    expect(inquiry).toContain("חצי-חצי");
    expect(inquiry).toContain("ברילוצ׳ה");
    expect(tripInquiryMessage(trip, "en")).toContain("Hatzi-Hatzi");
    const relay = relayWhatsAppMessage(
      trip,
      { ...trip, id: "t2", names: "מאיה ואלון", pickupHubs: ["el-calafate"], dropoffHubs: ["bariloche"] },
      ["el-calafate"],
      "he",
    );
    expect(relay).toContain("חצי-חצי");
    expect(relay).toContain("מקטע 1");
    expect(relay).toContain("מסירה ב");
    expect(relay).toContain("אל קלפאטה");
  });
});
