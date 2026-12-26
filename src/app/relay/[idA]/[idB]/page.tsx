"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { RelayTimeline } from "@/components/RelayTimeline";
import { evaluateRelay } from "@/lib/matching";
import type { MatchResult, PublicTrip } from "@/lib/types";

export default function RelayPage({
  params,
}: {
  params: Promise<{ idA: string; idB: string }>;
}) {
  const { idA, idB } = use(params);
  const { copy } = useLang();
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch(`/api/trips/${idA}`), fetch(`/api/trips/${idB}`)])
      .then(async ([aRes, bRes]) => {
        const aData = (await aRes.json()) as { trip?: PublicTrip };
        const bData = (await bRes.json()) as { trip?: PublicTrip };
        if (cancelled) return;
        if (!aData.trip || !bData.trip) {
          setError("missing");
          return;
        }
        const result = evaluateRelay(aData.trip, bData.trip);
        if (!result) {
          setError("missing");
          return;
        }
        setMatch(result);
      })
      .catch(() => {
        if (!cancelled) setError("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [idA, idB]);

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm font-semibold text-[#D96B27]">
        {copy.backBoard}
      </Link>
      <h1 className="text-2xl font-bold">{copy.shareRelay}</h1>
      {error ? <p className="text-sm">{copy.relayMissing}</p> : null}
      {match ? <RelayTimeline match={match} /> : null}
    </div>
  );
}
