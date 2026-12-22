"use client";

import { useEffect, useId, useRef, useState } from "react";
import { categoryLabel } from "@/lib/text";

export type CategoryOption = { name: string | null; count: number; colour: string };

/** A category's key in the address and the selection: its name, or "other" for none */
export const optionKey = (name: string | null) => name ?? "other";

/**
 * A multi-select dropdown of categories, built as a button that opens a panel of checkboxes (the
 * disclosure pattern), so it works with a keyboard and screen readers without a package. Escape
 * or a click outside closes it and returns focus to the button.
 */
export function CategorySelect({
  options,
  selected,
  onChange,
}: {
  options: CategoryOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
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

  const chosen = options.filter((o) => selected.includes(optionKey(o.name)));
  const summary =
    chosen.length === 0
      ? "All categories"
      : chosen.length <= 2
        ? chosen.map((o) => categoryLabel(o.name)).join(", ")
        : `${chosen.length} categories`;

  const toggle = (key: string) =>
    onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);

  return (
    <div ref={root} className="relative min-w-0">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-full items-center gap-2 rounded-lg bg-surface px-3.5 text-sm font-semibold text-soil ring-1 ring-line transition-colors hover:ring-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        {/* "Category:" is shown from tablet width; screen readers always hear it */}
        <span className="sr-only text-muted sm:not-sr-only">Category:</span>
        <span className="min-w-0 flex-1 truncate text-left">{summary}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
        </svg>
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute left-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-surface p-2 ring-1 ring-line shadow-[0_12px_32px_-12px_rgb(31_26_20/0.3)] sm:right-0 sm:left-auto"
        >
          <fieldset>
            <legend className="sr-only">Show stories in these categories</legend>
            {options.map((o) => {
              const key = optionKey(o.name);
              return (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-page has-[:focus-visible]:bg-page"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(key)}
                    onChange={() => toggle(key)}
                    className="size-4 accent-leaf"
                  />
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ background: o.colour }} />
                  <span className="flex-1 font-medium">{categoryLabel(o.name)}</span>
                  <span className="text-muted tabular-nums">
                    {o.count}
                    <span className="sr-only"> {o.count === 1 ? "story" : "stories"}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <div className="mt-1 flex items-center justify-between border-t border-line px-1 pt-2">
            <button
              type="button"
              onClick={() => onChange([])}
              disabled={selected.length === 0}
              className="rounded-md px-2 py-1.5 text-sm font-semibold text-leaf underline-offset-4 hover:underline disabled:text-muted disabled:no-underline"
            >
              Show all
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                button.current?.focus();
              }}
              className="rounded-md bg-leaf px-3 py-1.5 text-sm font-semibold text-page hover:bg-leaf/90"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
