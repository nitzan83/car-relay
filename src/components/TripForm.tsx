"use client";

import { useMemo, useState } from "react";
import { endDateFromLength, tripLengthDays } from "@/lib/dates";
import { filterHubsForScope, hubsForDirection } from "@/lib/hubs";
import { LANGUAGE_CHIPS } from "@/lib/i18n";
import type {
  CarClass,
  CountryScope,
  Direction,
  Flexibility,
  InsurancePreference,
  PublicTrip,
  Transmission,
  TripInput,
} from "@/lib/types";
import { HubPicker } from "./HubPicker";
import { useLang } from "./LanguageProvider";

type TripFormState = Omit<TripInput, "direction"> & { direction: Direction | null };

const empty: TripFormState = {
  direction: null,
  countryScope: "both",
  pickupHubs: [],
  dropoffHubs: [],
  startDate: "2027-01-15",
  endDate: "2027-01-25",
  tripLengthDays: 11,
  flexibility: "flex12",
  transmission: "any",
  carClass: "any",
  crossBorder: true,
  targetUsd: 1000,
  maxUsd: 1400,
  names: "",
  partySize: 2,
  driverAges: "",
  languages: ["עברית"],
  depositPref: "discuss",
  insurancePreference: "flexible",
  notes: "",
  whatsapp: "",
  telegram: null,
  email: null,
};

export function tripToInput(trip: PublicTrip): TripInput {
  return {
    direction: trip.direction,
    countryScope: trip.countryScope ?? "both",
    pickupHubs: trip.pickupHubs,
    dropoffHubs: trip.dropoffHubs,
    startDate: trip.startDate,
    endDate: trip.endDate,
    tripLengthDays: trip.tripLengthDays,
    flexibility: trip.flexibility,
    transmission: trip.transmission,
    carClass: trip.carClass,
    crossBorder: trip.countryScope === "both" ? trip.crossBorder : false,
    targetUsd: trip.targetUsd,
    maxUsd: trip.maxUsd,
    names: trip.names,
    partySize: trip.partySize,
    driverAges: trip.driverAges,
    languages: trip.languages,
    depositPref: trip.depositPref,
    insurancePreference: trip.insurancePreference ?? "flexible",
    notes: trip.notes,
    whatsapp: trip.whatsapp,
    telegram: null,
    email: null,
  };
}

export function TripForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: TripInput;
  submitLabel: string;
  onSubmit: (input: TripInput) => Promise<void>;
}) {
  const { copy } = useLang();
  const [form, setForm] = useState<TripFormState>(
    initial ? { ...initial, direction: initial.direction } : empty,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const length = useMemo(
    () => tripLengthDays(form.startDate, form.endDate),
    [form.startDate, form.endDate],
  );

  function patch(partial: Partial<TripFormState>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  function selectDirection(direction: Direction) {
    setForm((current) => {
      if (current.direction === direction) return current;
      return {
        ...current,
        direction,
        pickupHubs: current.direction ? [] : current.pickupHubs,
        dropoffHubs: current.direction ? [] : current.dropoffHubs,
      };
    });
    setError("");
  }

  function selectCountryScope(countryScope: CountryScope) {
    setForm((current) => ({
      ...current,
      countryScope,
      pickupHubs: filterHubsForScope(current.pickupHubs, countryScope),
      dropoffHubs: filterHubsForScope(current.dropoffHubs, countryScope),
      crossBorder: countryScope === "both" ? current.crossBorder : false,
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.direction) {
      setError(copy.directionRequired);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSubmit({
        ...form,
        direction: form.direction,
        tripLengthDays: length,
        crossBorder: form.countryScope === "both" ? form.crossBorder : false,
        telegram: null,
        email: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card min-w-0 space-y-4 overflow-x-hidden p-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{copy.directionLabel}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ["north_to_south", copy.directionNorthToSouth, copy.directionNorthToSouthHint],
              ["south_to_north", copy.directionSouthToNorth, copy.directionSouthToNorthHint],
            ] as const
          ).map(([id, title, hint]) => {
            const selected = form.direction === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectDirection(id)}
                className={`rounded-2xl border px-3 py-3 text-start ${
                  selected
                    ? "border-[#16302B] bg-[#16302B] text-white"
                    : "border-[#16302B]/15 bg-white text-[#16302B]"
                }`}
              >
                <div className="text-base font-bold">{title}</div>
                <div className={`mt-1 text-xs leading-5 ${selected ? "text-white/80" : "text-[#16302B]/70"}`}>
                  {hint}
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>

      {form.direction ? (
        <>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">{copy.countryLabel}</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["chile_only", copy.countryChileOnly],
                  ["argentina_only", copy.countryArgentinaOnly],
                  ["both", copy.countryBoth],
                ] as const
              ).map(([id, label]) => {
                const selected = form.countryScope === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectCountryScope(id)}
                    className={`chip inline-flex max-w-full items-center gap-1.5 ${selected ? "chip-on" : ""}`}
                  >
                    <span>{label}</span>
                    {id === "chile_only" ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          selected ? "bg-white/20 text-white" : "bg-[#1E7F5C]/12 text-[#1E7F5C]"
                        }`}
                      >
                        {copy.cheaper}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="text-xs leading-5 text-[#16302B]/75">{copy.chileCheaperTip}</p>
          </fieldset>
          <HubPicker
            label={copy.pickup}
            value={form.pickupHubs}
            hubs={hubsForDirection(form.direction, "pickup", form.countryScope)}
            onChange={(pickupHubs) => patch({ pickupHubs })}
          />
          <HubPicker
            label={copy.dropoff}
            value={form.dropoffHubs}
            hubs={hubsForDirection(form.direction, "dropoff", form.countryScope)}
            onChange={(dropoffHubs) => patch({ dropoffHubs })}
          />
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#16302B]/20 bg-[#F7F5F0] px-4 py-5 text-sm leading-6 text-[#16302B]/70">
          {copy.chooseDirectionFirst}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-semibold">
          {copy.startDate}
          <input
            type="date"
            required
            value={form.startDate}
            onChange={(event) => {
              const startDate = event.target.value;
              patch({ startDate, endDate: endDateFromLength(startDate, length) });
            }}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
        <label className="text-sm font-semibold">
          {copy.tripLength}
          <input
            type="number"
            min={1}
            max={60}
            value={length}
            onChange={(event) => {
              const tripLength = Number(event.target.value) || 1;
              patch({
                tripLengthDays: tripLength,
                endDate: endDateFromLength(form.startDate, tripLength),
              });
            }}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
        <label className="col-span-2 text-sm font-semibold">
          {copy.endDate}
          <input
            type="date"
            required
            value={form.endDate}
            onChange={(event) => patch({ endDate: event.target.value })}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
      </div>

      <ChipRow
        label={copy.flexibility}
        value={form.flexibility}
        onChange={(flexibility) => patch({ flexibility })}
        options={[
          ["exact", copy.flexExact],
          ["flex12", copy.flex12],
          ["flex35", copy.flex35],
          ["open", copy.flexOpen],
        ]}
      />
      <ChipRow
        label={copy.transmission}
        value={form.transmission}
        onChange={(transmission) => patch({ transmission })}
        options={[
          ["automatic", copy.automatic],
          ["manual", copy.manual],
          ["any", copy.any],
        ]}
      />
      <ChipRow
        label={copy.carClass}
        value={form.carClass}
        onChange={(carClass) => patch({ carClass })}
        options={[
          ["4x4", copy.class4x4],
          ["suv", copy.classSuv],
          ["seven_seater", copy.classSevenSeater],
          ["campervan", copy.classCampervan],
          ["any", copy.classAny],
        ]}
      />

      {form.countryScope === "both" ? (
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={form.crossBorder}
            onChange={(event) => patch({ crossBorder: event.target.checked })}
            className="size-4 accent-[#1E7F5C]"
          />
          {copy.crossBorder}
        </label>
      ) : (
        <p className="text-sm leading-6 text-[#16302B]/75">{copy.noCrossBorderNeeded}</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-semibold">
          {copy.targetUsd}
          <input
            type="number"
            value={form.targetUsd ?? ""}
            onChange={(event) =>
              patch({ targetUsd: event.target.value ? Number(event.target.value) : null })
            }
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
        <label className="text-sm font-semibold">
          {copy.maxUsd}
          <input
            type="number"
            value={form.maxUsd ?? ""}
            onChange={(event) =>
              patch({ maxUsd: event.target.value ? Number(event.target.value) : null })
            }
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
      </div>

      <label className="block text-sm font-semibold">
        {copy.names}
        <input
          required
          value={form.names}
          onChange={(event) => patch({ names: event.target.value })}
          className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-semibold">
          {copy.partySize}
          <input
            type="number"
            min={1}
            max={12}
            value={form.partySize}
            onChange={(event) => patch({ partySize: Number(event.target.value) || 1 })}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
        <label className="text-sm font-semibold">
          {copy.driverAges}
          <input
            value={form.driverAges}
            onChange={(event) => patch({ driverAges: event.target.value })}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">{copy.languages}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {LANGUAGE_CHIPS.map((language) => {
            const on = form.languages.includes(language);
            return (
              <button
                key={language}
                type="button"
                onClick={() =>
                  patch({
                    languages: on
                      ? form.languages.filter((item) => item !== language)
                      : [...form.languages, language],
                  })
                }
                className={`chip ${on ? "chip-on" : ""}`}
              >
                {language}
              </button>
            );
          })}
        </div>
      </fieldset>

      <ChipRow
        label={copy.insurance}
        value={form.insurancePreference}
        onChange={(insurancePreference) => patch({ insurancePreference })}
        options={[
          ["full", copy.insuranceFull],
          ["gravel_windshield", copy.insuranceGravel],
          ["basic_card", copy.insuranceBasic],
          ["flexible", copy.insuranceFlexible],
        ]}
      />

      <label className="block text-sm font-semibold">
        {copy.whatsapp}
        <input
          required
          inputMode="tel"
          value={form.whatsapp}
          onChange={(event) => patch({ whatsapp: event.target.value })}
          placeholder="050-0000000"
          className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
        />
      </label>
      <label className="block text-sm font-semibold">
        {copy.notes}
        <textarea
          value={form.notes}
          onChange={(event) => patch({ notes: event.target.value })}
          rows={3}
          className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
        />
      </label>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-full bg-[#D96B27] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
      >
        {busy ? copy.posting : submitLabel}
      </button>
    </form>
  );
}

function ChipRow<T extends Flexibility | Transmission | CarClass | InsurancePreference>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={`chip ${value === id ? "chip-on" : ""}`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
