"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { TripForm, tripToInput } from "@/components/TripForm";
import type { PublicTrip, TripInput, TripRecord, TripStatus } from "@/lib/types";

export default function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { copy } = useLang();
  const router = useRouter();
  const [trip, setTrip] = useState<TripRecord | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function load() {
    const response = await fetch(`/api/manage/${token}`);
    const data = (await response.json()) as { trip?: TripRecord };
    if (!response.ok || !data.trip) {
      setError(copy.notFound);
      return;
    }
    setTrip(data.trip);
  }

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/manage/${token}`)
      .then(async (response) => {
        const data = (await response.json()) as { trip?: TripRecord };
        if (cancelled) return;
        if (!response.ok || !data.trip) {
          setError("missing");
          return;
        }
        setTrip(data.trip);
      })
      .catch(() => {
        if (!cancelled) setError("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function patch(body: Partial<TripInput> & { status?: TripStatus }) {
    if (!trip) return;
    const response = await fetch(`/api/trips/${trip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-edit-token": token },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as { trip?: PublicTrip; error?: string };
    if (!response.ok) throw new Error(data.error || "error");
    setSaved(true);
    await load();
  }

  async function remove() {
    if (!trip) return;
    if (!window.confirm(copy.confirmDelete)) return;
    await fetch(`/api/trips/${trip.id}`, {
      method: "DELETE",
      headers: { "x-edit-token": token },
    });
    router.push("/");
  }

  if (error) {
    return (
      <div className="space-y-3">
        <p>{copy.notFound}</p>
        <Link href="/">{copy.backBoard}</Link>
      </div>
    );
  }

  if (!trip) return <p className="text-sm">{copy.loading}</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{copy.manageTitle}</h1>
      <p className="text-sm text-[#16302B]/75">{copy.manageHint}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void patch({ status: "matched" })}
          className="rounded-full bg-[#1E7F5C] px-3 py-2 text-sm font-semibold text-white"
        >
          {copy.markMatched}
        </button>
        <button
          type="button"
          onClick={() => void patch({ status: "closed" })}
          className="rounded-full bg-[#16302B] px-3 py-2 text-sm font-semibold text-white"
        >
          {copy.markClosed}
        </button>
        <button
          type="button"
          onClick={() => void patch({ status: "open" })}
          className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
        >
          {copy.reopen}
        </button>
        <button
          type="button"
          onClick={() => void remove()}
          className="rounded-full border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700"
        >
          {copy.deleteTrip}
        </button>
      </div>
      {saved ? <p className="text-sm text-[#1E7F5C]">{copy.saveChanges}</p> : null}
      <TripForm
        initial={tripToInput(trip)}
        submitLabel={copy.saveChanges}
        onSubmit={async (input) => {
          await patch(input);
        }}
      />
    </div>
  );
}
