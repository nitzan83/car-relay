"use client";

import { useSyncExternalStore } from "react";
import { useLang } from "./LanguageProvider";

const STORAGE_KEY = "car-relay-checklist";
const EMPTY = [false, false, false, false, false];
const listeners = new Set<() => void>();
let cachedRaw = "";
let cachedChecks = EMPTY;

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readChecks(): boolean[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? "";
    if (raw === cachedRaw) return cachedChecks;
    cachedRaw = raw;
    if (!raw) {
      cachedChecks = EMPTY;
      return cachedChecks;
    }
    const parsed = JSON.parse(raw) as boolean[];
    cachedChecks =
      Array.isArray(parsed) && parsed.length === 5 ? parsed.map(Boolean) : EMPTY;
    return cachedChecks;
  } catch {
    cachedChecks = EMPTY;
    return cachedChecks;
  }
}

function writeChecks(next: boolean[]) {
  const raw = JSON.stringify(next);
  localStorage.setItem(STORAGE_KEY, raw);
  cachedRaw = raw;
  cachedChecks = next;
  emit();
}

export function HandoffChecklist() {
  const { copy } = useLang();
  const items = [copy.check1, copy.check2, copy.check3, copy.check4, copy.check5];
  const checked = useSyncExternalStore(subscribe, readChecks, () => EMPTY);

  function toggle(index: number) {
    writeChecks(checked.map((value, i) => (i === index ? !value : value)));
  }

  const done = checked.filter(Boolean).length;

  return (
    <section className="card space-y-3 p-4" data-road-section="checklist">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{copy.checklist}</h2>
          <p className="text-sm text-[#16302B]/75">{copy.checklistIntro}</p>
        </div>
        <div className="rounded-full bg-[#1E7F5C]/10 px-2.5 py-1 text-sm font-bold text-[#1E7F5C]">
          {done}/5
        </div>
      </div>
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li key={item}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#16302B]/10 bg-[#F7F5F0] p-3">
              <input
                type="checkbox"
                checked={checked[index]}
                onChange={() => toggle(index)}
                className="mt-1 size-4 accent-[#1E7F5C]"
              />
              <span className="text-sm leading-6">{item}</span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => writeChecks([...EMPTY])}
        className="rounded-full border border-[#16302B]/15 bg-white px-3 py-2 text-sm font-semibold"
      >
        {copy.checklistReset}
      </button>
    </section>
  );
}
