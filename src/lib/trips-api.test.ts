import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/trips/route";
import { memoryResetForTests } from "./memory-db";

const validBody = {
  direction: "south_to_north",
  pickupHubs: ["el-calafate"],
  dropoffHubs: ["bariloche"],
  startDate: "2027-01-19",
  endDate: "2027-01-29",
  flexibility: "flex12",
  transmission: "automatic",
  carClass: "suv",
  names: "מאיה ואלון",
  partySize: 2,
  whatsapp: "0501110002",
};

describe("POST /api/trips direction validation", () => {
  beforeEach(() => {
    process.env.USE_MEMORY_DB = "true";
    memoryResetForTests();
  });

  it("returns 400 when direction is missing", async () => {
    const { direction: _direction, ...body } = validBody;
    void _direction;
    const response = await POST(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    expect(response.status).toBe(400);
    const data = (await response.json()) as { error?: string };
    expect(data.error).toMatch(/direction/i);
  });

  it("creates a trip when direction is provided", async () => {
    const response = await POST(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validBody),
      }),
    );
    expect(response.status).toBe(201);
    const data = (await response.json()) as { trip?: { direction?: string; editToken?: string } };
    expect(data.trip?.direction).toBe("south_to_north");
    expect(data.trip && "editToken" in data.trip).toBe(false);
  });
});
