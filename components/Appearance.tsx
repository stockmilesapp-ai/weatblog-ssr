"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DARK_QUERY, PAGE_COLOURS, THEME_KEY, type Preference, type Theme } from "@/lib/theme";

const choices = [
  ["system", "System", <path key="system" d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 17h8m-4-4v4" />],
  ["day", "Day", <g key="day"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></g>],
  ["night", "Night", <path key="night" d="M20.8 14.1A9.1 9.1 0 0 1 9.9 3.2a9.1 9.1 0 1 0 10.9 10.9Z" />],
] as const;

function preference(): Preference {
  const value = document.documentElement.dataset.preference;
  return value === "day" || value === "night" ? value : "system";
}

function apply(choice: Preference) {
  const theme = choice === "system" ? (matchMedia(DARK_QUERY).matches ? "night" : "day") : choice;
  const root = document.documentElement;
  root.dataset.preference = choice;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAGE_COLOURS[theme]);
  window.dispatchEvent(new Event("weat-theme"));
}

function subscribe(notify: () => void) {
  window.addEventListener("weat-theme", notify);
  return () => window.removeEventListener("weat-theme", notify);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === "night" ? "night" : "day", () => "day");
}

function choose(choice: Preference) {
  apply(choice);
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage may be disabled. The selection still works in this tab.
  }
}

export function Appearance({ compact = false }: { compact?: boolean }) {
  const current = useSyncExternalStore(subscribe, preference, () => "system");
  useEffect(() => {
    const media = matchMedia(DARK_QUERY);
    const sync = () => apply(preference());
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) {
        const value = event.newValue;
        apply(value === "day" || value === "night" ? value : "system");
      }
    };
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return (
    <div role="group" aria-label="Appearance" className="flex shrink-0 gap-0.5 rounded-xl bg-paper p-1">
      {choices.map(([id, name, icon]) => (
        <button
          key={id}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={current === id}
          onClick={() => choose(id)}
          className="inline-flex min-h-8 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted hover:text-ink aria-pressed:bg-surface aria-pressed:text-leaf aria-pressed:shadow-sm pointer-coarse:min-h-10 pointer-coarse:min-w-10"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">{icon}</svg>
          <span className={compact ? "hidden lg:inline" : "hidden sm:inline"}>{name}</span>
        </button>
      ))}
    </div>
  );
}
