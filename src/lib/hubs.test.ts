import { describe, expect, it } from "vitest";
import {
  ALL_HUB_IDS,
  ARGENTINA_HUB_IDS,
  CHILE_HUB_IDS,
  allVisibleHubsSelected,
  countryScopesCompatible,
  formatHubListDisplay,
  hubsForDirection,
  inferDirection,
  toggleAllVisibleHubs,
  visibleHubIds,
} from "./hubs";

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

describe("country scope hub filtering", () => {
  it("shows only Chilean hubs for chile_only, still ordered by direction", () => {
    const pickup = hubsForDirection("north_to_south", "pickup", "chile_only").map((hub) => hub.id);
    expect(pickup).toEqual(["pucon", "puerto-montt", "coyhaique", "balmaceda", "puerto-natales", "punta-arenas"]);
    expect(pickup.every((id) => CHILE_HUB_IDS.includes(id))).toBe(true);
    expect(pickup).not.toContain("bariloche");
  });

  it("shows only Argentine hubs for argentina_only", () => {
    const dropoff = hubsForDirection("north_to_south", "dropoff", "argentina_only").map((hub) => hub.id);
    expect(dropoff[0]).toBe("ushuaia");
    expect(dropoff.every((id) => ARGENTINA_HUB_IDS.includes(id))).toBe(true);
    expect(dropoff).not.toContain("puerto-montt");
  });
});

describe("All hub selection and summaries", () => {
  it("selects every visible hub and keeps custom cities", () => {
    const visible = visibleHubIds("north_to_south", "pickup", "chile_only");
    const selected = toggleAllVisibleHubs(["custom:Futaleufú"], visible);
    expect(allVisibleHubsSelected(selected, visible)).toBe(true);
    expect(selected).toEqual([...visible, "custom:Futaleufú"]);
  });

  it("clears visible hubs when All is clicked again, keeping custom cities", () => {
    const visible = visibleHubIds("south_to_north", "dropoff", "argentina_only");
    const allSelected = [...visible, "custom:El Bolson"];
    expect(toggleAllVisibleHubs(allSelected, visible)).toEqual(["custom:El Bolson"]);
  });

  it("treats All as inactive when one visible hub is missing", () => {
    const visible = visibleHubIds("north_to_south", "pickup", "both");
    const partial = visible.slice(0, -1);
    expect(allVisibleHubsSelected(partial, visible)).toBe(false);
    expect(allVisibleHubsSelected(visible, visible)).toBe(true);
  });

  it("summarizes all hubs in a country or across Patagonia", () => {
    expect(formatHubListDisplay(CHILE_HUB_IDS, "he")).toBe("כל היעדים בצ׳ילה");
    expect(formatHubListDisplay(ARGENTINA_HUB_IDS, "en")).toBe("All destinations in Argentina");
    expect(formatHubListDisplay(ALL_HUB_IDS, "he")).toBe("כל היעדים");
    expect(formatHubListDisplay([...CHILE_HUB_IDS, "custom:Futaleufú"], "en")).toBe(
      "All destinations in Chile · Futaleufú",
    );
    expect(formatHubListDisplay(["bariloche", "el-calafate"], "he")).toContain("ברילוצ׳ה");
  });
});

describe("country scope matching compatibility", () => {
  it("never pairs Chile-only with Argentina-only", () => {
    expect(countryScopesCompatible("chile_only", "argentina_only")).toBe(false);
    expect(countryScopesCompatible("chile_only", "chile_only")).toBe(true);
    expect(countryScopesCompatible("both", "chile_only")).toBe(true);
    expect(countryScopesCompatible("both", "argentina_only")).toBe(true);
  });
});
