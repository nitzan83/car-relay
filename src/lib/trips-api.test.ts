import { beforeEach, describe, expect, it } from "vitest";
import { GET as getTrips, POST } from "@/app/api/trips/route";
import { PATCH } from "@/app/api/trips/[id]/route";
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
    const data = (await response.json()) as {
      trip?: { direction?: string; countryScope?: string; insurancePreference?: string; editToken?: string };
    };
    expect(data.trip?.direction).toBe("south_to_north");
    expect(data.trip?.countryScope).toBe("both");
    expect(data.trip?.insurancePreference).toBe("flexible");
    expect(data.trip && "editToken" in data.trip).toBe(false);
  });
});

describe("trip country scope, insurance, and car class API", () => {
  beforeEach(() => {
    process.env.USE_MEMORY_DB = "true";
    memoryResetForTests();
  });

  it("stores chile_only scope, insurance, and campervan class", async () => {
    const response = await POST(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validBody,
          direction: "north_to_south",
          countryScope: "chile_only",
          pickupHubs: ["puerto-montt"],
          dropoffHubs: ["balmaceda"],
          carClass: "campervan",
          insurancePreference: "full",
          crossBorder: true,
        }),
      }),
    );
    expect(response.status).toBe(201);
    const created = (await response.json()) as {
      trip?: {
        id: string;
        countryScope?: string;
        insurancePreference?: string;
        carClass?: string;
        crossBorder?: boolean;
      };
      editToken?: string;
    };
    expect(created.trip?.countryScope).toBe("chile_only");
    expect(created.trip?.insurancePreference).toBe("full");
    expect(created.trip?.carClass).toBe("campervan");
    expect(created.trip?.crossBorder).toBe(false);

    const list = await getTrips();
    const payload = (await list.json()) as {
      trips?: Array<{ id: string; countryScope?: string; insurancePreference?: string }>;
    };
    const stored = payload.trips?.find((trip) => trip.id === created.trip?.id);
    expect(stored?.countryScope).toBe("chile_only");
    expect(stored?.insurancePreference).toBe("full");

    const patched = await PATCH(
      new Request(`http://localhost/api/trips/${created.trip?.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-edit-token": created.editToken ?? "",
        },
        body: JSON.stringify({
          ...validBody,
          direction: "north_to_south",
          countryScope: "chile_only",
          pickupHubs: ["puerto-montt", "coyhaique"],
          dropoffHubs: ["balmaceda"],
          carClass: "seven_seater",
          insurancePreference: "gravel_windshield",
        }),
      }),
      { params: Promise.resolve({ id: created.trip?.id ?? "" }) },
    );
    expect(patched.status).toBe(200);
    const updated = (await patched.json()) as {
      trip?: { carClass?: string; insurancePreference?: string; pickupHubs?: string[] };
    };
    expect(updated.trip?.carClass).toBe("seven_seater");
    expect(updated.trip?.insurancePreference).toBe("gravel_windshield");
    expect(updated.trip?.pickupHubs).toEqual(["puerto-montt", "coyhaique"]);
  });

  it("creates a WhatsApp-only trip without telegram or email", async () => {
    const response = await POST(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validBody),
      }),
    );
    expect(response.status).toBe(201);
    const data = (await response.json()) as { trip?: { whatsapp?: string; telegram?: string | null; email?: string | null } };
    expect(data.trip?.whatsapp).toBe("0501110002");
    expect(data.trip?.telegram).toBeNull();
    expect(data.trip?.email).toBeNull();
  });
});
