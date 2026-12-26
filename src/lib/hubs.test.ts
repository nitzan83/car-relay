import { describe, expect, it } from "vitest";
import { hubsForDirection, inferDirection } from "./hubs";

describe("hub direction helpers", () => {
  it("puts northern pickup hubs first for north-to-south trips", () => {
    const pickup = hubsForDirection("north_to_south", "pickup").map((hub) => hub.id);
    const dropoff = hubsForDirection("north_to_south", "dropoff").map((hub) => hub.id);
    expect(pickup[0]).toBe("pucon");
    expect(pickup.at(-1)).toBe("ushuaia");
    expect(dropoff[0]).toBe("ushuaia");
    expect(dropoff.at(-1)).toBe("pucon");
  });

  it("puts southern pickup hubs first for south-to-north trips", () => {
    const pickup = hubsForDirection("south_to_north", "pickup").map((hub) => hub.id);
    const dropoff = hubsForDirection("south_to_north", "dropoff").map((hub) => hub.id);
    expect(pickup[0]).toBe("ushuaia");
    expect(dropoff[0]).toBe("pucon");
    expect(dropoff).toContain("bariloche");
    expect(dropoff.indexOf("bariloche")).toBeLessThan(dropoff.indexOf("el-calafate"));
  });

  it("infers direction from pickup and drop-off latitudes", () => {
    expect(inferDirection(["bariloche"], ["el-calafate"])).toBe("north_to_south");
    expect(inferDirection(["ushuaia"], ["bariloche"])).toBe("south_to_north");
    expect(inferDirection(["custom:foo"], ["custom:bar"])).toBe("north_to_south");
  });
});
