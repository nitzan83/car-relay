"use client";

import { useMemo, useState } from "react";
import { endDateFromLength, tripLengthDays } from "@/lib/dates";
import { LANGUAGE_CHIPS } from "@/lib/i18n";
import type {
  CarClass,
  DepositPref,
  Flexibility,
  PublicTrip,
  Transmission,
  TripInput,
} from "@/lib/types";
import { HubPicker } from "./HubPicker";
import { useLang } from "./LanguageProvider";

const empty: TripInput = {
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
  depositPref: "split",
  notes: "",
  whatsapp: "",
  telegram: "",
  email: "",
};

export function tripToInput(trip: PublicTrip): TripInput {
  return {
    pickupHubs: trip.pickupHubs,
    dropoffHubs: trip.dropoffHubs,
    startDate: trip.startDate,
    endDate: trip.endDate,
    tripLengthDays: trip.tripLengthDays,
    flexibility: trip.flexibility,
    transmission: trip.transmission,
    carClass: trip.carClass,
    crossBorder: trip.crossBorder,
    targetUsd: trip.targetUsd,
    maxUsd: trip.maxUsd,
    names: trip.names,
    partySize: trip.partySize,
    driverAges: trip.driverAges,
    languages: trip.languages,
    depositPref: trip.depositPref,
    notes: trip.notes,
    whatsapp: trip.whatsapp,
    telegram: trip.telegram,
    email: trip.email,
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
  const [form, setForm] = useState<TripInput>(initial ?? empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const length = useMemo(
    () => tripLengthDays(form.startDate, form.endDate),
    [form.startDate, form.endDate],
  );

  function patch(partial: Partial<TripInput>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit({ ...form, tripLengthDays: length, telegram: form.telegram || null, email: form.email || null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-4">
      <HubPicker
        label={copy.pickup}
        value={form.pickupHubs}
        onChange={(pickupHubs) => patch({ pickupHubs })}
      />
      <HubPicker
        label={copy.dropoff}
        value={form.dropoffHubs}
        onChange={(dropoffHubs) => patch({ dropoffHubs })}
      />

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
          ["any", copy.classAny],
        ]}
      />

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={form.crossBorder}
          onChange={(event) => patch({ crossBorder: event.target.checked })}
          className="size-4 accent-[#1E7F5C]"
        />
        {copy.crossBorder}
      </label>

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
        label={copy.deposit}
        value={form.depositPref}
        onChange={(depositPref) => patch({ depositPref })}
        options={[
          ["split", copy.depositSplit],
          ["one_pays", copy.depositOne],
          ["discuss", copy.depositDiscuss],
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
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-semibold">
          {copy.telegram}
          <input
            value={form.telegram ?? ""}
            onChange={(event) => patch({ telegram: event.target.value })}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
        <label className="text-sm font-semibold">
          {copy.email}
          <input
            type="email"
            value={form.email ?? ""}
            onChange={(event) => patch({ email: event.target.value })}
            className="mt-1 w-full rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 font-normal"
          />
        </label>
      </div>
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

function ChipRow<T extends Flexibility | Transmission | CarClass | DepositPref>({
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
