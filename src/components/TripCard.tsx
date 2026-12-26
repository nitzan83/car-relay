"use client";

import { useState } from "react";
import { formatDisplayDate } from "@/lib/dates";
import { directionLabel, flexibilityLabel } from "@/lib/i18n";
import { formatHubList } from "@/lib/hubs";
import { findMatchesForTrip } from "@/lib/matching";
import type { PublicTrip } from "@/lib/types";
import {
  buildWhatsAppUrl,
  mailtoUrl,
  telegramUrl,
  tripInquiryMessage,
} from "@/lib/whatsapp";
import { useLang } from "./LanguageProvider";
import { RelayTimeline } from "./RelayTimeline";

export function TripCard({ trip, allTrips }: { trip: PublicTrip; allTrips: PublicTrip[] }) {
  const { lang, copy } = useLang();
  const [open, setOpen] = useState(false);
  const matches = findMatchesForTrip(trip, allTrips);
  const arrow = lang === "he" ? "←" : "→";
  const inquiry = tripInquiryMessage(trip, lang);
  const wa = buildWhatsAppUrl(trip.whatsapp, inquiry);
  const tg = trip.telegram ? telegramUrl(trip.telegram) : null;
  const mail = trip.email
    ? mailtoUrl(trip.email, "Car Relay", inquiry)
    : null;

  return (
    <article className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-base font-bold leading-snug">
            {formatHubList(trip.pickupHubs, lang)} {arrow} {formatHubList(trip.dropoffHubs, lang)}
          </div>
          <div className="mt-1 text-sm text-[#16302B]/75">
            {formatDisplayDate(trip.startDate, lang)} – {formatDisplayDate(trip.endDate, lang)} ·{" "}
            {trip.tripLengthDays} {copy.days}
          </div>
          <div className="mt-2">
            <span className="rounded-full bg-[#D96B27]/10 px-2 py-0.5 text-[11px] font-semibold text-[#D96B27]">
              {directionLabel(lang, trip.direction)}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {trip.isSeed ? (
            <span className="rounded-full bg-[#16302B]/8 px-2 py-0.5 text-[11px] font-semibold">
              {copy.sampleBadge}
            </span>
          ) : null}
          <span className="rounded-full bg-[#1E7F5C]/10 px-2 py-0.5 text-[11px] font-semibold text-[#1E7F5C]">
            {matches.length === 1
              ? lang === "he"
                ? "התאמה אחת בכיוון ההפוך"
                : "1 opposite-direction match"
              : `${matches.length} ${copy.matchCount}`}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="chip">{flexibilityLabel(lang, trip.flexibility)}</span>
        <span className="chip">
          {trip.carClass === "4x4" ? copy.class4x4 : trip.carClass === "suv" ? copy.classSuv : copy.classAny}
        </span>
        <span className="chip">
          {trip.transmission === "automatic"
            ? copy.automatic
            : trip.transmission === "manual"
              ? copy.manual
              : copy.any}
        </span>
        {trip.crossBorder ? <span className="chip">{copy.crossBorder}</span> : null}
        {trip.maxUsd != null ? (
          <span className="chip">
            ${trip.targetUsd ?? "—"}–${trip.maxUsd} {copy.perLeg}
          </span>
        ) : null}
      </div>

      <div className="mt-3 text-sm">
        <span className="font-semibold">{trip.names}</span>
        <span className="text-[#16302B]/70">
          {" "}
          · {trip.partySize} {copy.party} · {trip.languages.join(" · ")}
        </span>
      </div>
      {trip.notes ? <p className="mt-2 text-sm text-[#16302B]/80">{trip.notes}</p> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-full bg-[#D96B27] px-3 py-2 text-sm font-semibold text-white"
        >
          {open ? copy.hideMatches : copy.viewMatches}
        </button>
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="rounded-full bg-[#1E7F5C] px-3 py-2 text-sm font-semibold text-white"
        >
          {copy.whatsappCta}
        </a>
        {tg ? (
          <a
            href={tg}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
          >
            {copy.telegramCta}
          </a>
        ) : null}
        {mail ? (
          <a
            href={mail}
            className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
          >
            {copy.emailCta}
          </a>
        ) : null}
      </div>

      {open ? (
        <div className="mt-4 space-y-3">
          {matches.length === 0 ? (
            <p className="text-sm text-[#16302B]/70">{copy.noImmediate}</p>
          ) : (
            matches.map((match) => (
              <RelayTimeline key={`${match.tripA.id}-${match.tripB.id}`} match={match} />
            ))
          )}
        </div>
      ) : null}
    </article>
  );
}
