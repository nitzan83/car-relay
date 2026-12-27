import type { CorridorId, CountryScope, Direction, HubCountry, Lang } from "./types";

export type Hub = {
  id: string;
  he: string;
  latin: string;
  lat: number;
  country: HubCountry;
};

export const DIRECTIONS: Direction[] = ["north_to_south", "south_to_north"];

export const COUNTRY_SCOPES: CountryScope[] = ["chile_only", "argentina_only", "both"];

export const HUBS: Hub[] = [
  { id: "bariloche", he: "ברילוצ׳ה", latin: "Bariloche", lat: -41.13, country: "argentina" },
  { id: "el-calafate", he: "אל קלפאטה", latin: "El Calafate", lat: -50.34, country: "argentina" },
  { id: "puerto-montt", he: "פוארטו מונט", latin: "Puerto Montt", lat: -41.47, country: "chile" },
  { id: "balmaceda", he: "בלמסדה", latin: "Balmaceda", lat: -45.92, country: "chile" },
  { id: "el-chalten", he: "אל צ׳אלטן", latin: "El Chaltén", lat: -49.33, country: "argentina" },
  { id: "ushuaia", he: "אושואיה", latin: "Ushuaia", lat: -54.8, country: "argentina" },
  { id: "punta-arenas", he: "פונטה ארנס", latin: "Punta Arenas", lat: -53.16, country: "chile" },
  { id: "puerto-natales", he: "פוארטו נטאלס", latin: "Puerto Natales", lat: -51.73, country: "chile" },
  { id: "pucon", he: "פוקון", latin: "Pucón", lat: -39.27, country: "chile" },
  { id: "villa-la-angostura", he: "וילה לה אנגוסטורה", latin: "Villa La Angostura", lat: -40.76, country: "argentina" },
  { id: "coyhaique", he: "קויחאיקה", latin: "Coyhaique", lat: -45.57, country: "chile" },
];

/** Northern hubs first, then mid-route, then far south. */
export const HUBS_NORTH_TO_SOUTH: string[] = [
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
];

export const CORRIDORS: {
  id: CorridorId;
  hubs: string[];
  he: string;
  en: string;
}[] = [
  { id: "all", hubs: [], he: "כל המסלולים", en: "All corridors" },
  {
    id: "bariloche-calafate",
    hubs: ["bariloche", "el-calafate", "el-chalten", "villa-la-angostura"],
    he: "ברילוצ׳ה ↔ אל קלפאטה",
    en: "Bariloche ↔ El Calafate",
  },
  {
    id: "montt-balmaceda",
    hubs: ["puerto-montt", "balmaceda", "coyhaique", "pucon"],
    he: "פוארטו מונט ↔ בלמסדה",
    en: "Puerto Montt ↔ Balmaceda",
  },
  {
    id: "calafate-ushuaia",
    hubs: ["el-calafate", "ushuaia", "puerto-natales", "punta-arenas"],
    he: "אל קלפאטה ↔ אושואיה",
    en: "El Calafate ↔ Ushuaia",
  },
];

const HUB_BY_ID = new Map(HUBS.map((hub) => [hub.id, hub]));

export const CHILE_HUB_IDS = HUBS.filter((hub) => hub.country === "chile").map((hub) => hub.id);
export const ARGENTINA_HUB_IDS = HUBS.filter((hub) => hub.country === "argentina").map((hub) => hub.id);
export const ALL_HUB_IDS = HUBS.map((hub) => hub.id);

export function isCustomHub(id: string): boolean {
  return id.startsWith("custom:");
}

export function customHubId(name: string): string {
  return `custom:${name.trim()}`;
}

export function customHubName(id: string): string {
  return isCustomHub(id) ? id.slice("custom:".length) : id;
}

export function normalizeHubKey(id: string): string {
  if (isCustomHub(id)) {
    return `custom:${customHubName(id).trim().toLowerCase()}`;
  }
  return id.trim().toLowerCase();
}

export function hubById(id: string): Hub | undefined {
  return HUB_BY_ID.get(id);
}

export function hubCountry(id: string): HubCountry | null {
  return hubById(id)?.country ?? null;
}

export function isDirection(value: unknown): value is Direction {
  return value === "north_to_south" || value === "south_to_north";
}

export function isCountryScope(value: unknown): value is CountryScope {
  return value === "both" || value === "chile_only" || value === "argentina_only";
}

export function countryForScope(scope: CountryScope): HubCountry | null {
  if (scope === "chile_only") return "chile";
  if (scope === "argentina_only") return "argentina";
  return null;
}

export function hubAllowedInScope(id: string, scope: CountryScope): boolean {
  if (isCustomHub(id)) return true;
  const country = hubCountry(id);
  if (!country) return false;
  const required = countryForScope(scope);
  return required == null || country === required;
}

export function filterHubsForScope(ids: string[], scope: CountryScope): string[] {
  return ids.filter((id) => hubAllowedInScope(id, scope));
}

export function hubsForDirection(
  direction: Direction,
  role: "pickup" | "dropoff",
  scope: CountryScope = "both",
): Hub[] {
  const northFirst =
    (direction === "north_to_south" && role === "pickup") ||
    (direction === "south_to_north" && role === "dropoff");
  const ids = northFirst ? HUBS_NORTH_TO_SOUTH : [...HUBS_NORTH_TO_SOUTH].reverse();
  const required = countryForScope(scope);
  return ids
    .map((id) => HUB_BY_ID.get(id))
    .filter((hub): hub is Hub => hub != null && (required == null || hub.country === required));
}

export function visibleHubIds(
  direction: Direction,
  role: "pickup" | "dropoff",
  scope: CountryScope = "both",
): string[] {
  return hubsForDirection(direction, role, scope).map((hub) => hub.id);
}

export function allVisibleHubsSelected(value: string[], visibleIds: string[]): boolean {
  if (visibleIds.length === 0) return false;
  const selected = new Set(value.map(normalizeHubKey));
  return visibleIds.every((id) => selected.has(normalizeHubKey(id)));
}

export function toggleAllVisibleHubs(value: string[], visibleIds: string[]): string[] {
  const custom = value.filter(isCustomHub);
  if (allVisibleHubsSelected(value, visibleIds)) {
    return custom;
  }
  return [...visibleIds, ...custom];
}

function sameHubSet(ids: string[], expected: string[]): boolean {
  const unique = [...new Set(ids.map(normalizeHubKey))];
  if (unique.length !== expected.length) return false;
  const keys = new Set(unique);
  return expected.every((id) => keys.has(normalizeHubKey(id)));
}

export type HubListSummary = "all" | "chile" | "argentina" | null;

export function hubListSummaryKind(ids: string[]): HubListSummary {
  const known = ids.filter((id) => !isCustomHub(id) && hubById(id));
  if (sameHubSet(known, ALL_HUB_IDS)) return "all";
  if (sameHubSet(known, CHILE_HUB_IDS)) return "chile";
  if (sameHubSet(known, ARGENTINA_HUB_IDS)) return "argentina";
  return null;
}

function averageLatitude(ids: string[]): number | null {
  const lats = ids
    .map((id) => hubById(id)?.lat)
    .filter((lat): lat is number => typeof lat === "number");
  if (lats.length === 0) return null;
  return lats.reduce((sum, lat) => sum + lat, 0) / lats.length;
}

export function inferDirection(pickupHubs: string[], dropoffHubs: string[]): Direction {
  const pickupLat = averageLatitude(pickupHubs);
  const dropoffLat = averageLatitude(dropoffHubs);
  if (pickupLat == null || dropoffLat == null) return "north_to_south";
  return pickupLat >= dropoffLat ? "north_to_south" : "south_to_north";
}

export function formatHub(id: string, lang: Lang): string {
  if (isCustomHub(id)) return customHubName(id);
  const hub = hubById(id);
  if (!hub) return id;
  if (lang === "he") return `${hub.he} (${hub.latin})`;
  return `${hub.latin} (${hub.he})`;
}

export function formatHubShort(id: string, lang: Lang): string {
  if (isCustomHub(id)) return customHubName(id);
  const hub = hubById(id);
  if (!hub) return id;
  return lang === "he" ? hub.he : hub.latin;
}

export function formatHubList(ids: string[], lang: Lang, short = false): string {
  return ids.map((id) => (short ? formatHubShort(id, lang) : formatHub(id, lang))).join(" · ");
}

export function formatHubListDisplay(ids: string[], lang: Lang, short = false): string {
  const kind = hubListSummaryKind(ids);
  const custom = ids.filter(isCustomHub);
  if (!kind) return formatHubList(ids, lang, short);
  const summary =
    kind === "all"
      ? lang === "he"
        ? "כל היעדים"
        : "All destinations"
      : kind === "chile"
        ? lang === "he"
          ? "כל היעדים בצ׳ילה"
          : "All destinations in Chile"
        : lang === "he"
          ? "כל היעדים בארגנטינה"
          : "All destinations in Argentina";
  if (custom.length === 0) return summary;
  return `${summary} · ${formatHubList(custom, lang, short)}`;
}

export function hubsOverlap(a: string[], b: string[]): string[] {
  const keysB = new Map(b.map((id) => [normalizeHubKey(id), id]));
  const shared: string[] = [];
  for (const id of a) {
    const match = keysB.get(normalizeHubKey(id));
    if (match && !shared.some((item) => normalizeHubKey(item) === normalizeHubKey(id))) {
      shared.push(id);
    }
  }
  return shared;
}

export function tripTouchesCorridor(
  pickupHubs: string[],
  dropoffHubs: string[],
  corridorId: CorridorId,
): boolean {
  if (corridorId === "all") return true;
  const corridor = CORRIDORS.find((item) => item.id === corridorId);
  if (!corridor) return true;
  const keys = new Set(corridor.hubs.map(normalizeHubKey));
  return [...pickupHubs, ...dropoffHubs].some((id) => keys.has(normalizeHubKey(id)));
}

export function countryScopesCompatible(a: CountryScope, b: CountryScope): boolean {
  if (a === "both" || b === "both") return true;
  return a === b;
}

export function inferCountryScope(pickupHubs: string[], dropoffHubs: string[]): CountryScope {
  const countries = new Set(
    [...pickupHubs, ...dropoffHubs]
      .map((id) => hubCountry(id))
      .filter((country): country is HubCountry => country != null),
  );
  if (countries.size === 1 && countries.has("chile")) return "chile_only";
  if (countries.size === 1 && countries.has("argentina")) return "argentina_only";
  return "both";
}

export function estimateSavings(handoffHubs: string[]): { min: number; max: number } {
  const keys = handoffHubs.map(normalizeHubKey);
  if (keys.some((key) => key.includes("ushuaia") || key.includes("natales") || key.includes("arenas"))) {
    return { min: 1200, max: 2200 };
  }
  if (keys.some((key) => key.includes("balmaceda") || key.includes("coyhaique") || key.includes("montt"))) {
    return { min: 1500, max: 2500 };
  }
  if (keys.some((key) => key.includes("calafate") || key.includes("chalten") || key.includes("bariloche"))) {
    return { min: 1400, max: 2400 };
  }
  return { min: 1000, max: 2500 };
}
