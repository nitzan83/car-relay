import type { CorridorId, Lang } from "./types";

export type Hub = {
  id: string;
  he: string;
  latin: string;
};

export const HUBS: Hub[] = [
  { id: "bariloche", he: "ברילוצ׳ה", latin: "Bariloche" },
  { id: "el-calafate", he: "אל קלפאטה", latin: "El Calafate" },
  { id: "puerto-montt", he: "פוארטו מונט", latin: "Puerto Montt" },
  { id: "balmaceda", he: "בלמסדה", latin: "Balmaceda" },
  { id: "el-chalten", he: "אל צ׳אלטן", latin: "El Chaltén" },
  { id: "ushuaia", he: "אושואיה", latin: "Ushuaia" },
  { id: "punta-arenas", he: "פונטה ארנס", latin: "Punta Arenas" },
  { id: "puerto-natales", he: "פוארטו נטאלס", latin: "Puerto Natales" },
  { id: "pucon", he: "פוקון", latin: "Pucón" },
  { id: "villa-la-angostura", he: "וילה לה אנגוסטורה", latin: "Villa La Angostura" },
  { id: "coyhaique", he: "קויחאיקה", latin: "Coyhaique" },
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
