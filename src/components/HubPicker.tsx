"use client";

import { useState } from "react";
import {
  allVisibleHubsSelected,
  customHubId,
  formatHub,
  HUBS,
  isCustomHub,
  toggleAllVisibleHubs,
  type Hub,
} from "@/lib/hubs";
import { useLang } from "./LanguageProvider";

export function HubPicker({
  label,
  value,
  onChange,
  hubs = HUBS,
}: {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  hubs?: Hub[];
}) {
  const { lang, copy } = useLang();
  const [custom, setCustom] = useState("");
  const visibleIds = hubs.map((hub) => hub.id);
  const allOn = allVisibleHubsSelected(value, visibleIds);

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  function toggleAll() {
    onChange(toggleAllVisibleHubs(value, visibleIds));
  }

  function addCustom() {
    const name = custom.trim();
    if (name.length < 2) return;
    const id = customHubId(name);
    if (!value.includes(id)) onChange([...value, id]);
    setCustom("");
  }

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={allOn}
          onClick={toggleAll}
          className={`chip chip-all ${allOn ? "chip-on" : ""}`}
        >
          {copy.allHubs}
        </button>
        {hubs.map((hub) => (
          <button
            key={hub.id}
            type="button"
            onClick={() => toggle(hub.id)}
            className={`chip ${value.includes(hub.id) ? "chip-on" : ""}`}
          >
            {formatHub(hub.id, lang)}
          </button>
        ))}
        {value.filter(isCustomHub).map((id) => (
          <button key={id} type="button" onClick={() => toggle(id)} className="chip chip-on">
            {formatHub(id, lang)}
          </button>
        ))}
      </div>
      <div className="flex min-w-0 gap-2">
        <input
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          placeholder={copy.customCity}
          className="min-w-0 flex-1 rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={addCustom}
          className="shrink-0 rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
        >
          {copy.addCity}
        </button>
      </div>
    </fieldset>
  );
}
