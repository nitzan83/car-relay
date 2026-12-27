"use client";

import { useState } from "react";
import { useLang } from "./LanguageProvider";

export function RouteExplainer() {
  const { copy } = useLang();
  const [open, setOpen] = useState(false);

  return (
    <section className="card min-w-0 overflow-x-hidden" data-road-section="explainer">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="route-explainer-panel"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-start"
      >
        <span className="min-w-0 text-sm font-semibold leading-6">{copy.explainerTitle}</span>
        <span
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-base font-bold leading-none text-[#16302B]/70"
        >
          {open ? "−" : "+"}
        </span>
      </button>
      <div
        id="route-explainer-panel"
        hidden={!open}
        className="space-y-3 border-t border-[#16302B]/10 px-4 py-3"
      >
        <p className="text-sm leading-6 text-[#16302B]/85">
          <span className="font-semibold">{copy.explainerProblemLabel}</span> {copy.explainerProblem}
        </p>
        <p className="text-sm leading-6 text-[#16302B]/85">
          <span className="font-semibold">{copy.explainerSolutionLabel}</span> {copy.explainerSolution}
        </p>
        <p className="text-sm leading-6 text-[#16302B]/85">
          <span className="font-semibold">{copy.explainerChileLabel}</span> {copy.explainerChile}
        </p>
      </div>
    </section>
  );
}
