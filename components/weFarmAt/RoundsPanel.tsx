"use client";

import { useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { SpinnerIcon } from "@/components/comments/icons";
import { groupByRound, phaseOf, rupees, todayInIndia, totals, UNITS, type LedgerEntry, type Round } from "@/lib/ledger";
import { EntryPicker } from "./EntryPicker";
import { Field, INPUT } from "./JournalForm";
import { RoundBox } from "./RoundBox";

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const NOTE_MAX = 2000;
// One batch saves the round and tags its entries; Firestore allows 500 writes in one
const MAX_ENTRIES = 400;

const failureOf = (error: unknown) =>
  error instanceof FirebaseError && error.code === "permission-denied"
    ? "This couldn’t be saved. Sign out, sign in again and try once more."
    : "Couldn’t reach the server. Check your connection and try again.";

const OUTLINE =
  "inline-flex h-10 cursor-pointer items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-soil hover:border-leaf disabled:cursor-wait pointer-coarse:h-11";
const PRIMARY =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-ledger px-5 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 disabled:cursor-not-allowed disabled:opacity-60";

type Mode = null | { kind: "new"; final: boolean } | { kind: "edit"; id: string };

/**
 * The owner's rounds: the open round with "Settle round N" and "End the crop" (or, once ended,
 * "Reopen the crop"), then every settled round with "Edit round". The settle form takes the
 * place of the open round's box.
 */
export function RoundsPanel({
  journalId,
  endOn,
  acres,
  entries,
  rounds,
  onChanged,
}: {
  journalId: string;
  endOn: string;
  acres: number;
  entries: LedgerEntry[];
  rounds: Round[];
  /** Reloads entries and rounds after a change */
  onChanged: () => Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>(null);
  const [reopening, setReopening] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { inRound, open } = groupByRound(entries, rounds);
  const ended = rounds.find((r) => r.final);
  const next = (rounds.at(-1)?.round ?? 0) + 1;

  if (mode) {
    const editing = mode.kind === "edit" ? rounds.find((r) => r.id === mode.id) : undefined;
    return (
      <RoundForm
        journalId={journalId}
        acres={acres}
        open={open}
        round={editing ?? null}
        roundEntries={editing ? (inRound.get(editing.id) ?? []) : []}
        number={editing?.round ?? next}
        isLatest={!editing || editing.id === rounds.at(-1)?.id}
        startFinal={mode.kind === "new" ? mode.final : (editing?.final ?? false)}
        onClose={async (changed) => {
          if (changed) await onChanged();
          setMode(null);
        }}
      />
    );
  }

  async function reopen() {
    if (!ended) return;
    setReopening(true);
    setFailure(null);
    try {
      const { setFinal } = await import("@/lib/client/ledger");
      await setFinal(journalId, ended.id, false);
      await onChanged();
    } catch (error) {
      console.error("setFinal failed", error);
      setFailure(failureOf(error));
    } finally {
      setReopening(false);
    }
  }

  const over = phaseOf(endOn, todayInIndia(), false) === "completed";
  const openTotals = totals(open);

  return (
    <div className="flex flex-col gap-4">
      {ended ? (
        <div className="rounded-2xl border border-dashed border-line px-5 py-5 sm:px-6">
          <p className="max-w-prose text-ink/80">
            The crop ended with round {ended.round}. You can still correct entries and rounds. Reopen it to add new ones.
          </p>
          <button type="button" onClick={reopen} disabled={reopening} className={`mt-4 gap-2 ${OUTLINE}`}>
            {reopening && <SpinnerIcon />}
            Reopen the crop
          </button>
          {open.length > 0 && (
            <p className="mt-3 text-sm text-muted">
              {open.length} {open.length === 1 ? "entry is" : "entries are"} in no round. Edit a round to add them.
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-line px-5 py-5 sm:px-6">
          <p className="flex flex-wrap items-baseline gap-x-2 font-semibold text-ink">
            Open round {next}
            <span className="text-sm font-normal text-muted tabular-nums">
              · {open.length} {open.length === 1 ? "entry" : "entries"}
              {open.length > 0 && ` · ${openTotals.profit < 0 ? `Loss − ${rupees(openTotals.profit)}` : `Profit ${rupees(openTotals.profit)}`}`}
            </span>
          </p>
          <p className="mt-1 max-w-prose text-sm text-ink/80">
            {over
              ? "Your expected end of crop has passed. Settle the round once its yield is sold, or end the crop."
              : "When this round’s yield is sold, settle it: pick its entries and the round shows its own profit. Keep adding rounds until you end the crop."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setMode({ kind: "new", final: false })} disabled={open.length === 0} className={PRIMARY}>
              Settle round {next}
            </button>
            <button type="button" onClick={() => setMode({ kind: "new", final: true })} disabled={open.length === 0 && rounds.length === 0} className={OUTLINE}>
              End the crop
            </button>
          </div>
          {open.length === 0 && <p className="mt-2 text-sm text-muted">Add this round’s entries to the ledger first.</p>}
        </div>
      )}
      {failure && (
        <p role="alert" className="text-sm text-danger">
          {failure}
        </p>
      )}

      {[...rounds].reverse().map((r) => (
        <RoundBox key={r.id} round={r} entries={inRound.get(r.id) ?? []} acres={acres}>
          <button type="button" onClick={() => setMode({ kind: "edit", id: r.id })} className={`mt-4 ${OUTLINE}`}>
            Edit round {r.round}
          </button>
        </RoundBox>
      ))}
    </div>
  );
}

type Values = { settledOn: string; quantity: string; unit: string; note: string };
type Errors = Partial<Record<keyof Values | "entries", string>>;

function RoundForm({
  journalId,
  acres,
  open,
  round,
  roundEntries,
  number,
  isLatest,
  startFinal,
  onClose,
}: {
  journalId: string;
  acres: number;
  /** Entries in no round yet */
  open: LedgerEntry[];
  /** The round being edited; null when settling a new one */
  round: Round | null;
  roundEntries: LedgerEntry[];
  number: number;
  /** Only the latest round can be undone or end the crop */
  isLatest: boolean;
  startFinal: boolean;
  onClose: (changed: boolean) => void;
}) {
  const choices = [...roundEntries, ...open].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const [start] = useState(() => ({
    values: {
      settledOn: round?.settledOn ?? todayInIndia(),
      quantity: round?.quantity ? String(round.quantity) : "",
      unit: round?.unit || "bags",
      note: round?.note ?? "",
    } satisfies Values,
    selected: new Set((round ? roundEntries : open).map((e) => e.id)),
    final: startFinal,
  }));
  const [values, setValues] = useState(start.values);
  const [selected, setSelected] = useState(start.selected);
  const [final, setFinal] = useState(start.final);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"saving" | "undoing" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, []);

  const chosen = choices.filter((e) => selected.has(e.id));
  const { profit } = totals(chosen);
  const dirty =
    JSON.stringify(values) !== JSON.stringify(start.values) ||
    final !== start.final ||
    selected.size !== start.selected.size ||
    [...selected].some((id) => !start.selected.has(id));

  const change = (key: keyof Values, value: string) => {
    setValues({ ...values, [key]: value });
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };
  const leave = () => {
    if (dirty && !window.confirm("Discard your changes to this round?")) return;
    onClose(false);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Errors = {};
    if (!DAY.test(values.settledOn)) errors.settledOn = "Choose the day you settled.";
    const raw = values.quantity.replace(/[,\s]/g, "");
    const quantity = raw ? Number(raw) : null;
    if (quantity !== null && !(Number.isFinite(quantity) && quantity > 0 && quantity <= 10_000_000))
      errors.quantity = "Enter how much you sold, for example 42, or leave it empty.";
    if (chosen.length === 0) errors.entries = "Select at least one entry for this round.";
    else if (chosen.length > MAX_ENTRIES) errors.entries = `A round can hold up to ${MAX_ENTRIES} entries.`;
    setErrors(errors);
    setFailure(null);
    if (Object.keys(errors).length) {
      document.getElementById(`journal-round-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    const current = new Set(roundEntries.map((e) => e.id));
    const add = chosen.filter((e) => !current.has(e.id)).map((e) => e.id);
    const remove = roundEntries.filter((e) => !selected.has(e.id)).map((e) => e.id);
    setBusy("saving");
    try {
      const { saveRound } = await import("@/lib/client/ledger");
      await saveRound(
        journalId,
        round?.id ?? null,
        {
          round: number,
          settledOn: values.settledOn,
          quantity: quantity === null ? null : Math.round(quantity * 100) / 100,
          unit: quantity === null ? "" : values.unit,
          note: values.note.trim(),
          final: isLatest && final,
        },
        add,
        remove,
      );
      onClose(true);
    } catch (error) {
      console.error("saveRound failed", error);
      setFailure(failureOf(error));
      setBusy(null);
    }
  }

  async function undo() {
    if (!round) return;
    setBusy("undoing");
    setFailure(null);
    try {
      const { undoRound } = await import("@/lib/client/ledger");
      await undoRound(journalId, round.id, roundEntries.map((e) => e.id));
      onClose(true);
    } catch (error) {
      console.error("undoRound failed", error);
      setFailure(failureOf(error));
      setBusy(null);
      setConfirmUndo(false);
    }
  }

  return (
    <div ref={top} className="scroll-mt-20">
      <h4 ref={heading} tabIndex={-1} className="text-lg font-bold text-soil outline-none">
        {round ? `Edit round ${number}` : final ? `End the crop with round ${number}` : `Settle round ${number}`}
      </h4>
      <p className="mt-1 text-sm text-muted">
        Pick this round’s entries; its profit comes from them. Add the sale to the ledger as Money in first.
      </p>

      <form onSubmit={submit} noValidate className="mt-3 rounded-2xl border border-line bg-surface/50 px-4 pt-4 pb-5 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="round-entries" label="Entries in this round" error={errors.entries} wide>
            {(p) => (
              <EntryPicker
                id={p.id}
                entries={choices}
                selected={selected}
                onChange={(next) => {
                  setSelected(next);
                  if (errors.entries) setErrors({ ...errors, entries: undefined });
                }}
                invalid={p["aria-invalid"]}
                describedBy={p["aria-describedby"]}
              />
            )}
          </Field>
          <p className="sm:col-span-2 -mt-1 text-sm text-ink tabular-nums">
            This round:{" "}
            <strong className={`font-bold ${profit < 0 ? "text-danger" : "text-leaf"}`}>
              {profit < 0 ? "Loss − " : "Profit "}
              {rupees(profit)}
            </strong>
            <span className="text-muted">
              {" "}
              · {profit < 0 ? "− " : ""}
              {rupees(profit / acres)} an acre
            </span>
          </p>
          <Field id="round-settledOn" label="Settled on" error={errors.settledOn}>
            {(p) => <input {...p} type="date" value={values.settledOn} onChange={(e) => change("settledOn", e.target.value)} className={INPUT} />}
          </Field>
          <Field id="round-quantity" label="Quantity sold" hint="Optional" error={errors.quantity}>
            {(p) => (
              <div className="flex gap-2">
                <input
                  {...p}
                  type="text"
                  inputMode="decimal"
                  value={values.quantity}
                  onChange={(e) => change("quantity", e.target.value)}
                  placeholder="42"
                  autoComplete="off"
                  className={`${INPUT} min-w-0 flex-1 tabular-nums`}
                />
                <select aria-label="Unit" value={values.unit} onChange={(e) => change("unit", e.target.value)} className={`${INPUT.replace("w-full", "w-32")} shrink-0`}>
                  {UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </Field>
          <Field id="round-note" label="How the round went" hint={`Optional · ${values.note.length.toLocaleString("en-IN")} / ${NOTE_MAX.toLocaleString("en-IN")}`} wide>
            {(p) => (
              <textarea
                {...p}
                rows={4}
                value={values.note}
                onChange={(e) => change("note", e.target.value)}
                maxLength={NOTE_MAX}
                placeholder="The price you got, what paid off, what you’d change next time."
                className={`${INPUT} h-auto py-2.5 leading-relaxed`}
              />
            )}
          </Field>
          {isLatest && (
            <label className="flex cursor-pointer items-start gap-3 sm:col-span-2">
              <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} className="mt-0.5 size-4.5 shrink-0 accent-ledger" />
              <span>
                <span className="font-semibold text-ink">This is the last round: end the crop</span>
                <span className="block text-sm text-muted">The journal is marked Ended. You can reopen it later.</span>
              </span>
            </label>
          )}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {round &&
              isLatest &&
              (confirmUndo ? (
                <div role="group" aria-label={`Undo round ${number}?`} className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-ink">Undo round {number}? Its entries go back to the open round.</span>
                  <button
                    type="button"
                    onClick={undo}
                    disabled={busy !== null}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-danger px-4 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-80 pointer-coarse:h-11"
                  >
                    {busy === "undoing" && <SpinnerIcon />}
                    {busy === "undoing" ? "Undoing…" : "Undo"}
                  </button>
                  <button type="button" onClick={() => setConfirmUndo(false)} disabled={busy !== null} className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
                    Keep it
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmUndo(true)} disabled={busy !== null} className="cursor-pointer py-1 text-sm font-semibold text-danger underline-offset-4 hover:underline">
                  Undo round {number}
                </button>
              ))}
          </div>
          <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center">
            <button type="button" onClick={leave} disabled={busy !== null} className="cursor-pointer py-1 text-center text-sm font-semibold text-leaf underline-offset-4 hover:underline">
              Cancel
            </button>
            <button type="submit" disabled={busy !== null} className={`${PRIMARY} px-6 disabled:cursor-wait`}>
              {busy === "saving" && <SpinnerIcon />}
              {busy === "saving" ? "Saving…" : round ? "Save round" : final ? "Settle and end the crop" : `Settle round ${number}`}
            </button>
          </div>
        </div>
        {failure && (
          <p role="alert" className="mt-3 text-sm text-danger sm:text-right">
            {failure}
          </p>
        )}
      </form>
    </div>
  );
}
