"use client";

import { useEffect, useId, useState } from "react";
import type { Round } from "@/lib/ledger";
import { firstLine, photoUrl, roundOfDay, type JournalNote } from "@/lib/notes";
import { formatDay } from "@/lib/weFarmAt";
import { CameraIcon } from "./icons";
import { RoundDot } from "./RoundDot";

type Owner = { onAdd: () => void; onEdit: (id: string) => void };

const roundLabel = (round: Round | null) => (round ? `During round ${round.round}` : "Open round");

/**
 * The field notes as a timeline, newest first. Each note is closed to its date and first line;
 * opening it shows the whole note. Built on the server for everyone; the owner also gets Add note
 * and Edit note. `focusId`: a note just saved, shown open.
 */
export function NotesTimeline({
  journalId,
  notes,
  rounds,
  owner,
  focusId = null,
}: {
  journalId: string;
  notes: JournalNote[];
  rounds: Round[];
  owner?: Owner;
  focusId?: string | null;
}) {
  const ids = useId();
  const [open, setOpen] = useState<Set<string>>(() => new Set(focusId ? [focusId] : []));
  const allOpen = notes.length > 0 && notes.every((n) => open.has(n.id));

  // Bring a note the owner just saved into view (after the page has settled)
  useEffect(() => {
    if (!focusId) return;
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
    <div>
      {(owner || notes.length > 1) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {notes.length > 1 ? (
            <button
              type="button"
              onClick={() => setOpen(allOpen ? new Set() : new Set(notes.map((n) => n.id)))}
              className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
            >
              {allOpen ? "Close all" : "Open all"}
            </button>
          ) : (
            <span />
          )}
          {owner && (
            <button
              type="button"
              onClick={owner.onAdd}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-ledger px-4 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 pointer-coarse:h-11"
            >
              <span aria-hidden="true">+</span>Add note
            </button>
          )}
        </div>
      )}

      {notes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          {owner
            ? "No notes yet. Write down what you see in the field: the first flowers, a pest, the rain. No money needed."
            : "No notes yet."}
        </p>
      ) : (
        <ol className="relative">
          {notes.map((n, i) => {
            const isOpen = open.has(n.id);
            const round = roundOfDay(n.notedOn, rounds);
            const detailId = `${ids}-${n.id}-detail`;
            const photoCount = n.imageIds.length;
            const photosLabel = `${photoCount} ${photoCount === 1 ? "photo" : "photos"}`;
            const title = firstLine(n.text) || photosLabel;
            const rest = n.text.trim().slice(firstLine(n.text).length).trim();
            return (
              <li key={n.id} id={`${ids}-${n.id}`} className="relative scroll-mt-24 pb-2 pl-10">
                {/* The line joining the notes; it stops at the last one */}
                {i < notes.length - 1 && <span aria-hidden="true" className="absolute top-8 bottom-0 left-3 w-px bg-line" />}
                <span className="absolute top-2.5 left-0">
                  <RoundDot round={round} label={roundLabel(round)} />
                </span>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={detailId}
                  onClick={() => toggle(n.id)}
                  className={`flex w-full cursor-pointer items-start gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-paper/60 ${isOpen ? "bg-paper/60" : ""}`}
                >
                  <Chevron open={isOpen} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm text-muted tabular-nums">
                      {formatDay(n.notedOn)}
                      {photoCount > 0 && firstLine(n.text) && (
                        <span className="inline-flex items-center gap-1">
                          <CameraIcon className="size-3.5" />
                          <span className="sr-only">, </span>
                          {photosLabel}
                        </span>
                      )}
                    </span>
                    <span className={`mt-0.5 block font-semibold text-ink ${isOpen ? "break-words" : "truncate"}`}>{title}</span>
                  </span>
                </button>
                {isOpen && (
                  <div id={detailId} className="px-3 pt-1 pb-4 pl-8.5">
                    <p className="text-xs text-muted">{roundLabel(round)}</p>
                    {rest && <p className="mt-1.5 max-w-prose leading-relaxed whitespace-pre-line text-ink">{rest}</p>}
                    {photoCount > 0 && (
                      <ul className="mt-3 grid max-w-lg grid-cols-2 gap-2 sm:grid-cols-4">
                        {n.imageIds.map((id, k) => (
                          <li key={id}>
                            <a
                              href={photoUrl(journalId, id)}
                              target="_blank"
                              rel="noopener"
                              className="block overflow-hidden rounded-lg border border-line bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element -- the site's own photo route, already sized */}
                              <img
                                src={photoUrl(journalId, id, true)}
                                alt={`Photo ${k + 1} of ${photoCount}, ${formatDay(n.notedOn)}. Opens the full size.`}
                                loading="lazy"
                                decoding="async"
                                className="aspect-square w-full object-cover transition-transform duration-200 hover:scale-103"
                              />
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                    {owner && (
                      <button
                        type="button"
                        onClick={() => owner.onEdit(n.id)}
                        className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-soil hover:border-leaf pointer-coarse:h-11"
                      >
                        Edit note
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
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
