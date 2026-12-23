"use client";

import { Fragment, useEffect, useId, useState } from "react";
import { categoryLabel, rupees, totals, type LedgerEntry } from "@/lib/ledger";
import { formatDay, shortDay } from "@/lib/weFarmAt";

/** Spent, money in and profit (or loss), with the per-acre figures under them */
export function LedgerTotals({ entries, acres }: { entries: LedgerEntry[]; acres: number }) {
  const { spent, received, profit } = totals(entries);
  const loss = profit < 0;
  const perAcre = (n: number) => rupees(n / acres);
  return (
    <div>
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        <Tile label="Spent" value={rupees(spent)} />
        <Tile label="Money in" value={rupees(received)} />
        <Tile label={loss ? "Loss" : "Profit"} value={`${loss ? "− " : ""}${rupees(profit)}`} tone={loss ? "text-danger" : "text-leaf"} />
      </dl>
      {spent + received > 0 && (
        <p className="mt-2 text-sm text-muted tabular-nums">
          {perAcre(spent)} spent an acre · {perAcre(profit)} {loss ? "lost" : "profit"} an acre
        </p>
      )}
    </div>
  );
}

function Tile({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-paper px-3 py-2.5 sm:px-4 sm:py-3">
      <dt className="text-xs text-muted sm:text-sm">{label}</dt>
      <dd className={`mt-0.5 truncate text-base font-bold tabular-nums sm:text-xl ${tone}`}>{value}</dd>
    </div>
  );
}

type Owner = { onAdd: () => void; onEdit: (id: string) => void };

/**
 * The ledger as a table, oldest first. Each row opens to show the farmer's experience. The owner
 * also gets "Add entry" and, in an opened row, "Edit". `focusId` opens that row and scrolls to it
 * (after a save).
 */
export function LedgerSheet({
  entries,
  acres,
  owner,
  focusId,
}: {
  entries: LedgerEntry[];
  acres: number;
  owner?: Owner;
  focusId?: string | null;
}) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(focusId ? [focusId] : []));
  const ids = useId();

  useEffect(() => {
    if (!focusId) return;
    // After the form closes the browser puts back the old scroll position; scroll once that's done
    const timer = setTimeout(() => document.getElementById(`${ids}-${focusId}`)?.scrollIntoView({ block: "center" }), 120);
    return () => clearTimeout(timer);
  }, [focusId, ids]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      <LedgerTotals entries={entries} acres={acres} />

      <div>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-soil">Entries</h3>
          {owner && (
            <button
              type="button"
              onClick={owner.onAdd}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-ledger px-4 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 pointer-coarse:h-11"
            >
              <span aria-hidden="true" className="text-base leading-none">
                +
              </span>
              Add entry
            </button>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            {owner ? "No entries yet. Add your first expense, like seed or ploughing." : "No entries yet."}
          </p>
        ) : (
          <table className="mt-3 w-full table-fixed border-collapse text-sm sm:text-base">
            <caption className="sr-only">Ledger entries, oldest first. Open a row to read the farmer’s experience.</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs font-semibold text-muted sm:text-sm">
                <th scope="col" className="w-18 py-2 pr-2 font-semibold sm:w-32">
                  Date
                </th>
                <th scope="col" className="py-2 pr-2 font-semibold">
                  Item
                </th>
                <th scope="col" className="w-28 py-2 text-right font-semibold sm:w-36">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => {
                const isOpen = open.has(e.id);
                const detailId = `${ids}-${e.id}-detail`;
                return (
                  <Fragment key={e.id}>
                    <tr
                      id={`${ids}-${e.id}`}
                      onClick={() => toggle(e.id)}
                      className={`cursor-pointer align-top hover:bg-paper/60 ${isOpen ? "bg-paper/60" : "border-b border-line"}`}
                    >
                      <td className="py-3 pr-2 text-muted tabular-nums">
                        <span className="sm:hidden">{shortDay(e.date)}</span>
                        <span className="hidden sm:inline">{formatDay(e.date)}</span>
                      </td>
                      <td className="py-3 pr-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={detailId}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            toggle(e.id);
                          }}
                          className="flex w-full cursor-pointer items-start gap-1.5 text-left text-ink"
                        >
                          <Chevron open={isOpen} />
                          <span className="min-w-0">
                            <span className="font-semibold break-words">{e.item}</span>
                            <span className="mt-1 block text-xs text-muted sm:mt-0 sm:ml-2 sm:inline">{categoryLabel(e.kind, e.category)}</span>
                          </span>
                        </button>
                      </td>
                      <td className={`py-3 text-right font-semibold whitespace-nowrap tabular-nums ${e.kind === "in" ? "text-leaf" : "text-ink"}`}>
                        <span className="sr-only">{e.kind === "in" ? "Money in" : "Spent"} </span>
                        <span aria-hidden="true">{e.kind === "in" ? "+ " : "− "}</span>
                        {rupees(e.amount)}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr id={detailId} className="border-b border-line bg-paper/60">
                        <td colSpan={3} className="px-1 pt-0 pb-4 sm:pl-32">
                          <p className="text-xs text-muted">
                            {formatDay(e.date)} · {e.kind === "in" ? "Money in" : "Spent"} · {categoryLabel(e.kind, e.category)}
                          </p>
                          {e.note ? (
                            <p className="mt-1.5 max-w-prose leading-relaxed whitespace-pre-line text-ink">{e.note}</p>
                          ) : (
                            <p className="mt-1.5 text-muted">No experience written for this entry.</p>
                          )}
                          {owner && (
                            <button
                              type="button"
                              onClick={() => owner.onEdit(e.id)}
                              className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-soil hover:border-leaf pointer-coarse:h-11"
                            >
                              Edit entry
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`mt-1 size-3.5 shrink-0 text-muted transition-transform duration-150 ${open ? "rotate-90" : ""}`}
    >
      <path d="m6 3 5 5-5 5" />
    </svg>
  );
}
