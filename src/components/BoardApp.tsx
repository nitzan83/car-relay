"use client";

import { useEffect, useMemo, useState } from "react";
import { CORRIDORS, formatHub, HUBS, tripTouchesCorridor } from "@/lib/hubs";
import { findActiveRelays } from "@/lib/matching";
import type { CarClass, CorridorId, CountryScope, Direction, PublicTrip, Transmission } from "@/lib/types";
import { HandoffChecklist } from "./HandoffChecklist";
import { useLang } from "./LanguageProvider";
import { RelayTimeline } from "./RelayTimeline";
import { RouteExplainer } from "./RouteExplainer";
import { TripCard } from "./TripCard";

type Tab = "board" | "relays" | "checklist";

export function BoardApp() {
  const { lang, copy } = useLang();
  const [tab, setTab] = useState<Tab>("board");
  const [trips, setTrips] = useState<PublicTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [corridor, setCorridor] = useState<CorridorId>("all");
  const [direction, setDirection] = useState<Direction | "all">("all");
  const [countryScope, setCountryScope] = useState<CountryScope | "all">("all");
  const [hub, setHub] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [transmission, setTransmission] = useState<Transmission | "all">("all");
  const [carClass, setCarClass] = useState<CarClass | "all">("all");
  const [maxBudget, setMaxBudget] = useState("");
  const [showSamples, setShowSamples] = useState(true);

  async function load() {
    try {
      const response = await fetch("/api/trips");
      const data = (await response.json()) as { trips?: PublicTrip[]; error?: string };
      if (!response.ok) throw new Error(data.error || copy.dbError);
      setTrips(data.trips ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.dbError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/trips")
      .then(async (response) => {
        const data = (await response.json()) as { trips?: PublicTrip[]; error?: string };
        if (!response.ok) throw new Error(data.error || "db");
        if (!cancelled) {
          setTrips(data.trips ?? []);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("db");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    return trips.filter((trip) => {
      if (!showSamples && trip.isSeed) return false;
      if (trip.status !== "open") return false;
      if (!tripTouchesCorridor(trip.pickupHubs, trip.dropoffHubs, corridor)) return false;
      if (direction !== "all" && trip.direction !== direction) return false;
      if (countryScope !== "all" && trip.countryScope !== countryScope) return false;
      if (hub && ![...trip.pickupHubs, ...trip.dropoffHubs].includes(hub)) return false;
      if (dateFrom && trip.endDate < dateFrom) return false;
      if (dateTo && trip.startDate > dateTo) return false;
      if (transmission !== "all" && trip.transmission !== "any" && trip.transmission !== transmission) {
        return false;
      }
      if (carClass !== "all" && trip.carClass !== "any" && trip.carClass !== carClass) return false;
      if (maxBudget && trip.maxUsd != null && trip.maxUsd > Number(maxBudget)) return false;
      return true;
    });
  }, [trips, showSamples, corridor, direction, countryScope, hub, dateFrom, dateTo, transmission, carClass, maxBudget]);

  const relays = useMemo(() => findActiveRelays(visible), [visible]);

  async function deleteSamples() {
    await fetch("/api/trips/seeds", { method: "DELETE" });
    await load();
  }

  return (
    <div className="home-road-lane min-w-0 space-y-4 overflow-x-hidden">
      <section className="space-y-1" data-road-section="hero">
        <h1 className="text-2xl font-bold leading-tight">
          {copy.tagline}
          <span data-road-anchor="start" className="road-pin ms-3" aria-hidden="true" />
        </h1>
        <p className="text-sm leading-6 text-[#16302B]/80">{copy.valueProp}</p>
      </section>

      <RouteExplainer />

      <div className="flex gap-2 overflow-x-auto pb-1" data-road-section="tabs">
        {(
          [
            ["board", copy.board],
            ["relays", copy.activeRelays],
            ["checklist", copy.checklist],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`chip shrink-0 ${tab === id ? "chip-on" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== "checklist" ? (
        <section className="card space-y-3 p-3" data-road-section="filters">
          <div className="text-sm font-semibold">{copy.filters}</div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {CORRIDORS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCorridor(item.id)}
                className={`chip shrink-0 ${corridor === item.id ? "chip-on" : ""}`}
              >
                {lang === "he" ? item.he : item.en}
              </button>
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(
              [
                ["all", copy.directionAll],
                ["north_to_south", copy.directionNorthToSouth],
                ["south_to_north", copy.directionSouthToNorth],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDirection(id)}
                className={`chip shrink-0 ${direction === id ? "chip-on" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(
              [
                ["all", copy.countryAll],
                ["chile_only", copy.countryChileOnly],
                ["argentina_only", copy.countryArgentinaOnly],
                ["both", copy.countryBoth],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCountryScope(id)}
                className={`chip shrink-0 ${countryScope === id ? "chip-on" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <select
              value={hub}
              onChange={(event) => setHub(event.target.value)}
              className="rounded-xl border border-[#16302B]/15 bg-white px-2 py-2 text-sm"
            >
              <option value="">{copy.anyHub}</option>
              {HUBS.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatHub(item.id, lang)}
                </option>
              ))}
            </select>
            <select
              value={transmission}
              onChange={(event) => setTransmission(event.target.value as Transmission | "all")}
              className="rounded-xl border border-[#16302B]/15 bg-white px-2 py-2 text-sm"
            >
              <option value="all">{copy.transmission}: {copy.any}</option>
              <option value="automatic">{copy.automatic}</option>
              <option value="manual">{copy.manual}</option>
            </select>
            <select
              value={carClass}
              onChange={(event) => setCarClass(event.target.value as CarClass | "all")}
              className="rounded-xl border border-[#16302B]/15 bg-white px-2 py-2 text-sm"
            >
              <option value="all">{copy.carClass}: {copy.any}</option>
              <option value="4x4">{copy.class4x4}</option>
              <option value="suv">{copy.classSuv}</option>
              <option value="seven_seater">{copy.classSevenSeater}</option>
              <option value="campervan">{copy.classCampervan}</option>
            </select>
            <input
              type="number"
              value={maxBudget}
              onChange={(event) => setMaxBudget(event.target.value)}
              placeholder={copy.maxBudget}
              className="rounded-xl border border-[#16302B]/15 bg-white px-2 py-2 text-sm"
            />
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              className="rounded-xl border border-[#16302B]/15 bg-white px-2 py-2 text-sm"
              aria-label={copy.dateFrom}
            />
            <input
              type="date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
              className="rounded-xl border border-[#16302B]/15 bg-white px-2 py-2 text-sm"
              aria-label={copy.dateTo}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showSamples}
                onChange={(event) => setShowSamples(event.target.checked)}
                className="size-4 accent-[#1E7F5C]"
              />
              {copy.showSamples}
            </label>
            <button
              type="button"
              onClick={() => void deleteSamples()}
              className="rounded-full border border-[#16302B]/15 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              {copy.deleteSamples}
            </button>
          </div>
        </section>
      ) : null}

      {loading ? <p className="text-sm">{copy.loading}</p> : null}
      {error ? <p className="text-sm text-red-700">{copy.dbError}</p> : null}

      {tab === "board" && !loading ? (
        <div className="grid gap-3 md:grid-cols-2" data-road-section="board">
          {visible.length === 0 ? <p className="text-sm">{copy.noTrips}</p> : null}
          {visible.map((trip) => (
            <TripCard key={trip.id} trip={trip} allTrips={visible} />
          ))}
        </div>
      ) : null}

      {tab === "relays" && !loading ? (
        <div className="space-y-3" data-road-section="relays">
          {relays.length === 0 ? <p className="text-sm">{copy.noRelays}</p> : null}
          {relays.map((match) => (
            <RelayTimeline key={`${match.tripA.id}-${match.tripB.id}`} match={match} />
          ))}
        </div>
      ) : null}

      {tab === "checklist" ? <HandoffChecklist /> : null}
    </div>
  );
}
