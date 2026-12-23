"use client";

import { useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { SpinnerIcon } from "@/components/comments/icons";
import { phaseOf, rupees, todayInIndia, totals, UNITS, type LedgerEntry, type Settlement } from "@/lib/ledger";
import { Field, INPUT } from "./JournalForm";
import { SettlementBox } from "./SettlementBox";

type Values = { settledOn: string; quantity: string; unit: string; note: string };
type Errors = Partial<Record<keyof Values, string>>;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const NOTE_MAX = 2000;

const failureOf = (error: unknown) =>
  error instanceof FirebaseError && error.code === "permission-denied"
    ? "This couldn’t be saved. Sign out, sign in again and try once more."
    : "Couldn’t reach the server. Check your connection and try again.";

/**
 * The owner's side of the settlement: an invitation to settle, the settlement with Edit, or the
 * form in its place. Readers see the settlement box alone (from the page), or nothing yet.
 */
export function SettlementPanel({
  journalId,
  harvestOn,
  acres,
  entries,
  settlement,
  onChange,
}: {
  journalId: string;
  harvestOn: string;
  acres: number;
  entries: LedgerEntry[];
  settlement: Settlement | null;
  onChange: (settlement: Settlement | null) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <SettlementForm
        journalId={journalId}
        entries={entries}
        settlement={settlement}
        onClose={(next) => {
          if (next !== undefined) onChange(next);
          setEditing(false);
        }}
      />
    );
  }

  if (settlement) {
    return (
      <div>
        <SettlementBox settlement={settlement} entries={entries} acres={acres} />
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="mt-3 inline-flex h-10 cursor-pointer items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-soil hover:border-leaf pointer-coarse:h-11"
        >
          Edit settlement
        </button>
      </div>
    );
  }

  const over = phaseOf(harvestOn, todayInIndia(), false) === "completed";
  return (
    <div className="rounded-2xl border border-dashed border-line px-5 py-5 sm:px-6">
      <p className="max-w-prose text-ink/80">
        {over
          ? "Your harvest date has passed. Once the crop is sold, settle the season: the journal is marked Settled and shows your profit."
          : "When the season ends and the crop is sold, settle it here to show your final profit."}
      </p>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={
          over
            ? "mt-4 inline-flex h-11 cursor-pointer items-center rounded-lg bg-ledger px-5 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96"
            : "mt-4 inline-flex h-10 cursor-pointer items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-soil hover:border-leaf pointer-coarse:h-11"
        }
      >
        Settle this season
      </button>
    </div>
  );
}

/** onClose(next): the new settlement, null when undone, undefined when nothing changed */
function SettlementForm({
  journalId,
  entries,
  settlement,
  onClose,
}: {
  journalId: string;
  entries: LedgerEntry[];
  settlement: Settlement | null;
  onClose: (next?: Settlement | null) => void;
}) {
  const [start] = useState<Values>(() => ({
    settledOn: settlement?.settledOn ?? todayInIndia(),
    quantity: settlement?.quantity ? String(settlement.quantity) : "",
    unit: settlement?.unit || "bags",
    note: settlement?.note ?? "",
  }));
  const [values, setValues] = useState(start);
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

  const { profit } = totals(entries);
  const dirty = JSON.stringify(values) !== JSON.stringify(start);
  const change = (key: keyof Values, value: string) => {
    setValues({ ...values, [key]: value });
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };
  const leave = () => {
    if (dirty && !window.confirm("Discard your changes to the settlement?")) return;
    onClose();
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Errors = {};
    if (!DAY.test(values.settledOn)) errors.settledOn = "Choose the day you settled.";
    const raw = values.quantity.replace(/[,\s]/g, "");
    const quantity = raw ? Number(raw) : null;
    if (quantity !== null && !(Number.isFinite(quantity) && quantity > 0 && quantity <= 10_000_000))
      errors.quantity = "Enter how much you sold, for example 42, or leave it empty.";
    setErrors(errors);
    setFailure(null);
    if (Object.keys(errors).length) {
      document.getElementById(`journal-settle-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    const next: Settlement = {
      settledOn: values.settledOn,
      quantity: quantity === null ? null : Math.round(quantity * 100) / 100,
      unit: quantity === null ? "" : values.unit,
      note: values.note.trim(),
    };
    setBusy("saving");
    try {
      const { saveSettlement } = await import("@/lib/client/ledger");
      await saveSettlement(journalId, next);
      onClose(next);
    } catch (error) {
      console.error("saveSettlement failed", error);
      setFailure(failureOf(error));
      setBusy(null);
    }
  }

  async function undo() {
    setBusy("undoing");
    setFailure(null);
    try {
      const { deleteSettlement } = await import("@/lib/client/ledger");
      await deleteSettlement(journalId);
      onClose(null);
    } catch (error) {
      console.error("deleteSettlement failed", error);
      setFailure(failureOf(error));
      setBusy(null);
      setConfirmUndo(false);
    }
  }

  return (
    <div ref={top} className="scroll-mt-20">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-bold text-soil outline-none">
        {settlement ? "Edit settlement" : "Settle this season"}
      </h3>
      <p className="mt-1 text-sm text-muted">
        The profit comes from your ledger:{" "}
        <strong className={`font-semibold tabular-nums ${profit < 0 ? "text-danger" : "text-leaf"}`}>
          {profit < 0 ? "loss − " : ""}
          {rupees(profit)}
        </strong>
        . Add your sale to the ledger as Money in first.
      </p>

      <form onSubmit={submit} noValidate className="mt-3 rounded-2xl border border-line bg-surface/50 px-4 pt-4 pb-5 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="settle-settledOn" label="Settled on" error={errors.settledOn}>
            {(p) => <input {...p} type="date" value={values.settledOn} onChange={(e) => change("settledOn", e.target.value)} className={INPUT} />}
          </Field>
          <Field id="settle-quantity" label="Quantity sold" hint="Optional" error={errors.quantity}>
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
                <select
                  aria-label="Unit"
                  value={values.unit}
                  onChange={(e) => change("unit", e.target.value)}
                  className={`${INPUT.replace("w-full", "w-32")} shrink-0`}
                >
                  {UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </Field>
          <Field id="settle-note" label="How the season went" hint={`Optional · ${values.note.length.toLocaleString("en-IN")} / ${NOTE_MAX.toLocaleString("en-IN")}`} wide>
            {(p) => (
              <textarea
                {...p}
                rows={4}
                value={values.note}
                onChange={(e) => change("note", e.target.value)}
                maxLength={NOTE_MAX}
                placeholder="The price you got, what paid off, what you’d change next season."
                className={`${INPUT} h-auto py-2.5 leading-relaxed`}
              />
            )}
          </Field>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {settlement &&
              (confirmUndo ? (
                <div role="group" aria-label="Undo the settlement?" className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-ink">Undo the settlement?</span>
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
                  Undo settlement
                </button>
              ))}
          </div>
          <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center">
            <button type="button" onClick={leave} disabled={busy !== null} className="cursor-pointer py-1 text-center text-sm font-semibold text-leaf underline-offset-4 hover:underline">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy !== null}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-ledger px-6 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 disabled:cursor-wait disabled:opacity-80"
            >
              {busy === "saving" && <SpinnerIcon />}
              {busy === "saving" ? "Saving…" : "Save settlement"}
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
