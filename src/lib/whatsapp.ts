import { formatHubShort } from "./hubs";
import type { Lang, PublicTrip } from "./types";

export function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function normalizeWhatsAppDigits(phone: string): string {
  let digits = digitsOnly(phone);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) {
    digits = `972${digits.slice(1)}`;
  }
  return digits;
}

export function isPlausiblePhone(phone: string): boolean {
  const digits = normalizeWhatsAppDigits(phone);
  return digits.length >= 8 && digits.length <= 15;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const text = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${text}`;
}

export function telegramUrl(handle: string): string | null {
  const clean = handle.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9_]{5,32}$/.test(clean)) return null;
  return `https://t.me/${clean}`;
}

export function mailtoUrl(email: string, subject: string, body: string): string | null {
  const clean = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return null;
  return `mailto:${clean}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function tripInquiryMessage(trip: PublicTrip, lang: Lang): string {
  const from = trip.pickupHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  const to = trip.dropoffHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  if (lang === "he") {
    return `היי ${trip.names}, ראיתי את הנסיעה שלכם ב-Car Relay: ${from} ← ${to} (${trip.startDate}–${trip.endDate}). יש לי כיוון הפוך ואשמח לתאם מסירה באמצע הדרך.`;
  }
  return `Hi ${trip.names}, I saw your Car Relay trip: ${from} → ${to} (${trip.startDate}–${trip.endDate}). I am heading the opposite way and would like to coordinate a mid-route handoff.`;
}

export function relayWhatsAppMessage(
  tripA: PublicTrip,
  tripB: PublicTrip,
  handoffHubs: string[],
  lang: Lang,
): string {
  const city = handoffHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  const aFrom = tripA.pickupHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  const aTo = tripA.dropoffHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  const bFrom = tripB.pickupHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  const bTo = tripB.dropoffHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  if (lang === "he") {
    return [
      `היי, מצאנו התאמת Car Relay לפטגוניה.`,
      `מקטע 1: ${tripA.names} · ${aFrom} ← ${aTo} · ${tripA.startDate}–${tripA.endDate}`,
      `מסירה ב${city} בסביבות ${tripA.endDate} / ${tripB.startDate}`,
      `מקטע 2: ${tripB.names} · ${bFrom} ← ${bTo} · ${tripB.startDate}–${tripB.endDate}`,
      `אפשר לתאם בוואטסאפ את החוזה, ה-Permiso de Cruce והצ׳קליסט?`,
    ].join("\n");
  }
  return [
    `Hi, we found a Car Relay match in Patagonia.`,
    `Leg 1: ${tripA.names} · ${aFrom} → ${aTo} · ${tripA.startDate}–${tripA.endDate}`,
    `Handoff at ${city} around ${tripA.endDate} / ${tripB.startDate}`,
    `Leg 2: ${tripB.names} · ${bFrom} → ${bTo} · ${tripB.startDate}–${tripB.endDate}`,
    `Can we coordinate the rental contract, Permiso de Cruce, and handoff checklist on WhatsApp?`,
  ].join("\n");
}
