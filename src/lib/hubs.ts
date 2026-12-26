import type { CorridorId, Direction, Lang } from "./types";

export type Hub = {
  id: string;
  he: string;
  latin: string;
  lat: number;
};

export const DIRECTIONS: Direction[] = ["north_to_south", "south_to_north"];

export const HUBS: Hub[] = [
  { id: "bariloche", he: "ברילוצ׳ה", latin: "Bariloche", lat: -41.13 },
  { id: "el-calafate", he: "אל קלפאטה", latin: "El Calafate", lat: -50.34 },
  { id: "puerto-montt", he: "פוארטו מונט", latin: "Puerto Montt", lat: -41.47 },
  { id: "balmaceda", he: "בלמסדה", latin: "Balmaceda", lat: -45.92 },
  { id: "el-chalten", he: "אל צ׳אלטן", latin: "El Chaltén", lat: -49.33 },
  { id: "ushuaia", he: "אושואיה", latin: "Ushuaia", lat: -54.8 },
  { id: "punta-arenas", he: "פונטה ארנס", latin: "Punta Arenas", lat: -53.16 },
  { id: "puerto-natales", he: "פוארטו נטאלס", latin: "Puerto Natales", lat: -51.73 },
  { id: "pucon", he: "פוקון", latin: "Pucón", lat: -39.27 },
  { id: "villa-la-angostura", he: "וילה לה אנגוסטורה", latin: "Villa La Angostura", lat: -40.76 },
  { id: "coyhaique", he: "קויחאיקה", latin: "Coyhaique", lat: -45.57 },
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

export function isDirection(value: unknown): value is Direction {
  return value === "north_to_south" || value === "south_to_north";
}

export function hubsForDirection(direction: Direction, role: "pickup" | "dropoff"): Hub[] {
  const northFirst =
    (direction === "north_to_south" && role === "pickup") ||
    (direction === "south_to_north" && role === "dropoff");
  const ids = northFirst ? HUBS_NORTH_TO_SOUTH : [...HUBS_NORTH_TO_SOUTH].reverse();
  return ids.map((id) => HUB_BY_ID.get(id)).filter((hub): hub is Hub => Boolean(hub));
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
