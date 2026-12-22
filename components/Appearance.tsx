"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from "react";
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

function usePreference(): Preference {
  return useSyncExternalStore(subscribe, preference, () => "system");
}

/** Keeps the page in step with the device setting and with other tabs */
function useThemeSync() {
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
}

/** The three choices side by side, for the Studio's toolbar */
export function Appearance({ compact = false }: { compact?: boolean }) {
  const current = usePreference();
  useThemeSync();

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

const icon = (id: Preference) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
    {choices.find(([choice]) => choice === id)?.[2]}
  </svg>
);

/**
 * One button at the end of the site header, showing the theme in use (sun or moon), that opens a
 * small menu of System, Day and Night. Both icons are in the markup and CSS shows the one that
 * matches the page's data-theme, so the right one shows from the first paint, before hydration.
 * Keyboard: arrow keys, Home and End move between choices, Escape closes and returns focus.
 */
export function AppearanceMenu() {
  const current = usePreference();
  useThemeSync();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const currentName = choices.find(([id]) => id === current)?.[1] ?? "System";

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);

  useEffect(() => {
    if (!open) return;
    // Focus the current choice when the menu opens
    items().find((item) => item.getAttribute("aria-checked") === "true")?.focus();
    const close = (returnFocus: boolean) => {
      setOpen(false);
      if (returnFocus) button.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onFocus = (e: FocusEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  const onMenuKey = (e: ReactKeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "ArrowDown" ? (at + 1) % list.length
      : e.key === "ArrowUp" ? (at - 1 + list.length) % list.length
      : e.key === "Home" ? 0
      : e.key === "End" ? list.length - 1
      : e.key === "Tab" ? -2
      : -1;
    if (next === -2) setOpen(false);
    if (next < 0) return;
    e.preventDefault();
    list[next]?.focus();
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Appearance: ${currentName}`}
        title="Appearance"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex h-10 min-w-10 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-muted transition-colors hover:bg-paper hover:text-ink aria-expanded:bg-paper aria-expanded:text-ink"
      >
        <span className="block in-data-[theme=night]:hidden">{icon("day")}</span>
        <span className="hidden in-data-[theme=night]:block">{icon("night")}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={`hidden size-4 transition-transform sm:block ${open ? "rotate-180" : ""}`}>
          <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
        </svg>
      </button>

      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="Appearance"
          onKeyDown={onMenuKey}
          className="absolute right-0 z-40 mt-2 w-44 rounded-xl bg-surface p-1.5 ring-1 ring-line"
        >
          {choices.map(([id, name]) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={current === id}
              tabIndex={-1}
              onClick={() => {
                choose(id);
                setOpen(false);
                button.current?.focus();
              }}
              className="flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-ink hover:bg-page focus-visible:bg-page aria-checked:font-semibold aria-checked:text-leaf"
            >
              <span className="text-muted [[aria-checked=true]>&]:text-leaf">{icon(id)}</span>
              <span className="flex-1">{name}</span>
              {current === id && (
                <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden="true">
                  <path fillRule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" clipRule="evenodd" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
