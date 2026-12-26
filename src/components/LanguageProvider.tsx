"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { LANG_COOKIE, LANG_STORAGE_KEY, t, type Copy } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

type LanguageContextValue = {
  lang: Lang;
  dir: "rtl" | "ltr";
  copy: Copy;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readStoredLang(fallback: Lang): Lang {
  const stored = localStorage.getItem(LANG_STORAGE_KEY);
  if (stored === "en" || stored === "he") return stored;
  return fallback;
}

function persistLang(lang: Lang) {
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
}

export function LanguageProvider({
  children,
  initialLang,
}: {
  children: ReactNode;
  initialLang: Lang;
}) {
  const lang = useSyncExternalStore(
    subscribe,
    () => readStoredLang(initialLang),
    () => initialLang,
  );

  const setLang = useCallback((next: Lang) => {
    persistLang(next);
    emit();
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      dir: lang === "he" ? "rtl" : "ltr",
      copy: t(lang),
      setLang,
      toggleLang: () => setLang(lang === "he" ? "en" : "he"),
    }),
    [lang, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used within LanguageProvider");
  return ctx;
}
