"use client";

import Link from "next/link";
import { formatDisplayDate } from "@/lib/dates";
import { formatHubList, formatHubShort } from "@/lib/hubs";
import type { MatchResult } from "@/lib/types";
import { buildWhatsAppUrl, relayWhatsAppMessage } from "@/lib/whatsapp";
import { useLang } from "./LanguageProvider";

export function RelayTimeline({ match }: { match: MatchResult }) {
  const { lang, copy } = useLang();
  const city = match.breakdown.handoffHubs.map((id) => formatHubShort(id, lang)).join(" / ");
  const message = relayWhatsAppMessage(match.tripA, match.tripB, match.breakdown.handoffHubs, lang);
  const waA = buildWhatsAppUrl(match.tripA.whatsapp, message);
  const waB = buildWhatsAppUrl(match.tripB.whatsapp, message);
  const arrow = lang === "he" ? "←" : "→";

  return (
    <section className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{copy.relayTimeline}</h3>
        <div className="rounded-full bg-[#D96B27]/10 px-2.5 py-1 text-sm font-bold text-[#D96B27]">
          {copy.score}: {match.score}
        </div>
      </div>

      <div className="rounded-xl bg-[#16302B] px-3 py-3 text-sm text-white">
        <span className="font-semibold">{copy.leg1}</span> {arrow} {copy.handoffAt}
        {city} {arrow} <span className="font-semibold">{copy.leg2}</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <LegCard
          title={copy.leg1}
          names={match.tripA.names}
          route={`${formatHubList(match.tripA.pickupHubs, lang, true)} ${arrow} ${formatHubList(match.tripA.dropoffHubs, lang, true)}`}
          dates={`${formatDisplayDate(match.tripA.startDate, lang)} – ${formatDisplayDate(match.tripA.endDate, lang)}`}
        />
        <LegCard
          title={copy.leg2}
          names={match.tripB.names}
          route={`${formatHubList(match.tripB.pickupHubs, lang, true)} ${arrow} ${formatHubList(match.tripB.dropoffHubs, lang, true)}`}
          dates={`${formatDisplayDate(match.tripB.startDate, lang)} – ${formatDisplayDate(match.tripB.endDate, lang)}`}
        />
      </div>

      <ul className="space-y-1 text-sm text-[#16302B]/80">
        <li>
          {copy.dateGap}: {match.breakdown.dateGapDays} · {copy.flexibility} {match.breakdown.combinedFlexDays}
        </li>
        <li>
          {copy.sharedHandoff}: {formatHubList(match.breakdown.handoffHubs, lang)}
          {match.breakdown.fullLoop ? ` · ${copy.fullLoop}` : ""}
        </li>
        <li>
          {copy.vehicleFit}: {match.breakdown.vehicleScore}/25
        </li>
        <li>
          {copy.budgetFit}: {match.breakdown.budgetScore}/20
        </li>
        <li>
          {copy.savings}: ${match.estimatedSavingsUsd.min.toLocaleString()}–$
          {match.estimatedSavingsUsd.max.toLocaleString()}
        </li>
      </ul>

      <div className="flex flex-wrap gap-2">
        <a
          href={waA}
          target="_blank"
          rel="noreferrer"
          className="rounded-full bg-[#1E7F5C] px-3 py-2 text-sm font-semibold text-white"
        >
          {copy.whatsappCta} · {match.tripA.names}
        </a>
        <a
          href={waB}
          target="_blank"
          rel="noreferrer"
          className="rounded-full bg-[#1E7F5C] px-3 py-2 text-sm font-semibold text-white"
        >
          {copy.whatsappCta} · {match.tripB.names}
        </a>
        <Link
          href={`/relay/${match.tripA.id}/${match.tripB.id}`}
          className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
        >
          {copy.shareRelay}
        </Link>
      </div>
    </section>
  );
}

function LegCard({
  title,
  names,
  route,
  dates,
}: {
  title: string;
  names: string;
  route: string;
  dates: string;
}) {
  return (
    <div className="rounded-xl border border-[#16302B]/10 bg-[#F7F5F0] p-3">
      <div className="text-xs font-semibold text-[#D96B27]">{title}</div>
      <div className="font-semibold">{names}</div>
      <div className="text-sm">{route}</div>
      <div className="text-xs text-[#16302B]/70">{dates}</div>
    </div>
  );
}
