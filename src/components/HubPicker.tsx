"use client";

import { useState } from "react";
import { customHubId, formatHub, HUBS, isCustomHub, type Hub } from "@/lib/hubs";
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

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  function addCustom() {
    const name = custom.trim();
    if (name.length < 2) return;
    const id = customHubId(name);
    if (!value.includes(id)) onChange([...value, id]);
    setCustom("");
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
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
      <div className="flex gap-2">
        <input
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          placeholder={copy.customCity}
          className="min-w-0 flex-1 rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={addCustom}
          className="rounded-xl border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
        >
          {copy.addCity}
        </button>
      </div>
    </fieldset>
  );
}
