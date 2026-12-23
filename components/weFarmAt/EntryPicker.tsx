"use client";

import { useEffect, useId, useRef, useState } from "react";
import { rupees, totals, type LedgerEntry } from "@/lib/ledger";
import { shortDay } from "@/lib/weFarmAt";

/**
 * "Entries in this round": a dropdown whose button shows what is selected and what it adds up to,
 * opening a list with a checkbox on each entry (date, item, amount). One tap ticks one entry, on a
 * phone too. Escape or a click outside closes it.
 */
export function EntryPicker({
  id,
  entries,
  selected,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  entries: LedgerEntry[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        document.getElementById(id)?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, id]);

  const chosen = entries.filter((e) => selected.has(e.id));
  const { spent, received } = totals(chosen);
  const flip = (entryId: string) => {
    const next = new Set(selected);
    if (next.has(entryId)) next.delete(entryId);
    else next.add(entryId);
    onChange(next);
  };

  return (
    <div ref={box} className="relative">
      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        data-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-left text-base text-ink focus:border-leaf data-invalid:border-danger"
      >
        <span className="min-w-0 tabular-nums">
          <span className="font-semibold">
            {chosen.length} of {entries.length} selected
          </span>
          <span className="text-sm text-muted">
            {" "}
            · Spent {rupees(spent)} · In {rupees(received)}
          </span>
        </span>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div id={listId} className="mt-2 rounded-xl border border-line bg-surface ring-1 ring-line/40">
          <div className="flex gap-4 border-b border-line px-3 py-2">
            <button type="button" onClick={() => onChange(new Set(entries.map((e) => e.id)))} className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
              Select all
            </button>
            <button type="button" onClick={() => onChange(new Set())} className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
              Clear
            </button>
          </div>
          {entries.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">No entries to choose. Add them to the ledger first.</p>
          ) : (
            <ul role="group" aria-label="Entries in this round" className="max-h-80 overflow-y-auto overscroll-contain py-1">
              {entries.map((e) => (
                <li key={e.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-paper/60">
                    <input type="checkbox" checked={selected.has(e.id)} onChange={() => flip(e.id)} className="mt-0.5 size-4.5 shrink-0 accent-ledger" />
                    <span className="w-14 shrink-0 text-sm text-muted tabular-nums">{shortDay(e.date)}</span>
                    <span className="min-w-0 flex-1 text-sm break-words text-ink">{e.item}</span>
                    <span className={`shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums ${e.kind === "in" ? "text-leaf" : "text-ink"}`}>
                      {e.kind === "in" ? "+ " : "− "}
                      {rupees(e.amount)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
