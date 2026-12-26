"use client";

import Link from "next/link";
import { useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { RelayTimeline } from "@/components/RelayTimeline";
import { TripForm } from "@/components/TripForm";
import type { MatchResult, PublicTrip, TripInput } from "@/lib/types";

export default function PostPage() {
  const { copy } = useLang();
  const [result, setResult] = useState<{
    trip: PublicTrip;
    managePath: string;
    matches: MatchResult[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function onSubmit(input: TripInput) {
    const response = await fetch("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await response.json()) as {
      trip?: PublicTrip;
      managePath?: string;
      matches?: MatchResult[];
      error?: string;
    };
    if (!response.ok || !data.trip || !data.managePath) {
      throw new Error(data.error || "error");
    }
    setResult({ trip: data.trip, managePath: data.managePath, matches: data.matches ?? [] });
  }

  if (result) {
    const manageUrl =
      typeof window === "undefined" ? result.managePath : `${window.location.origin}${result.managePath}`;
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{copy.postedTitle}</h1>
        <section className="card space-y-2 p-4">
          <div className="text-sm font-semibold">{copy.secretLink}</div>
          <p className="text-sm text-[#16302B]/75">{copy.manageHint}</p>
          <code className="block overflow-x-auto rounded-xl bg-[#F7F5F0] p-3 text-xs">{manageUrl}</code>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(manageUrl);
                setCopied(true);
              }}
              className="rounded-full bg-[#16302B] px-3 py-2 text-sm font-semibold text-white"
            >
              {copied ? copy.copied : copy.copyLink}
            </button>
            <Link
              href={result.managePath}
              className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
            >
              {copy.manageTitle}
            </Link>
            <Link href="/" className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold">
              {copy.backBoard}
            </Link>
          </div>
        </section>
        <h2 className="text-lg font-bold">{copy.immediateMatches}</h2>
        {result.matches.length === 0 ? <p className="text-sm">{copy.noImmediate}</p> : null}
        {result.matches.map((match) => (
          <RelayTimeline key={`${match.tripA.id}-${match.tripB.id}`} match={match} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{copy.postTrip}</h1>
      <TripForm submitLabel={copy.submit} onSubmit={onSubmit} />
    </div>
  );
}
