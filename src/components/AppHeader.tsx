"use client";

import Link from "next/link";
import { useLang } from "./LanguageProvider";

export function AppHeader() {
  const { copy, toggleLang } = useLang();
  return (
    <header className="sticky top-0 z-30 border-b border-[#16302B]/10 bg-[#F7F5F0]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="min-w-0">
          <div className="text-lg font-bold tracking-tight text-[#16302B]">{copy.appName}</div>
          <div className="text-xs leading-4 text-[#16302B]/70">{copy.tagline}</div>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="rounded-full border border-[#16302B]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#16302B]"
            aria-label={copy.langToggle}
          >
            {copy.langToggle}
          </button>
          <Link
            href="/post"
            className="rounded-full bg-[#D96B27] px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
          >
            {copy.postTrip}
          </Link>
        </div>
      </div>
    </header>
  );
}
