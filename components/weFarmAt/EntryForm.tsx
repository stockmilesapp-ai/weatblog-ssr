"use client";

import { useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { SpinnerIcon } from "@/components/comments/icons";
import { CATEGORIES, LEDGER_LIMITS, type EntryInput, type EntryKind, type LedgerEntry } from "@/lib/ledger";
import { Field, INPUT } from "./JournalForm";

type Values = { date: string; kind: EntryKind; category: string; item: string; amount: string; note: string };
type Errors = Partial<Record<keyof Values, string>>;

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Today in the farmer's own time zone, as "2026-06-25" */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const valuesOf = (entry: LedgerEntry | null): Values =>
  entry
    ? { date: entry.date, kind: entry.kind, category: entry.category, item: entry.item, amount: String(entry.amount), note: entry.note }
    : { date: today(), kind: "out", category: "", item: "", amount: "", note: "" };

/** The same checks as the rules, with messages a farmer can act on */
function check(v: Values, settlementId: string): { errors: Errors; input: EntryInput | null } {
  const errors: Errors = {};
  if (!DAY.test(v.date)) errors.date = "Choose the day.";
  if (!CATEGORIES[v.kind].some((c) => c.value === v.category)) errors.category = "Choose what it was for.";
  if (!v.item.trim()) errors.item = v.kind === "in" ? "Say what you sold or received, for example Sold 42 bags." : "Say what you paid for, for example Urea, 2 bags.";
  const digits = v.amount.replace(/[₹,\s]/g, "");
  const amount = Number(digits);
  if (!/^\d+$/.test(digits) || amount < 1) errors.amount = "Enter the amount in whole rupees, for example 4800.";
  else if (amount > LEDGER_LIMITS.maxAmount) errors.amount = "Enter ₹1,00,00,000 or less.";
  if (Object.keys(errors).length) return { errors, input: null };
  return { errors, input: { date: v.date, kind: v.kind, category: v.category, item: v.item.trim(), amount, note: v.note.trim(), settlementId } };
}

const failureOf = (error: unknown) =>
  error instanceof FirebaseError && error.code === "permission-denied"
    ? "This couldn’t be saved. Sign out, sign in again and try once more."
    : "Couldn’t reach the server. Check your connection and try again.";

/**
 * Add or edit one ledger entry. It takes the table's place, so the farmer sees one thing at a
 * time; "Back to ledger" and Cancel ask first when something was changed.
 */
export function EntryForm({
  journalId,
  entry,
  settlementId,
  onClose,
}: {
  journalId: string;
  entry: LedgerEntry | null;
  /** The entry's round, kept as it is ("" for a new entry: it goes into the open round) */
  settlementId: string;
  /** savedId: the entry to show opened in the table; null when nothing was saved */
  onClose: (result: { savedId: string | null; changed: boolean }) => void;
}) {
  const [start] = useState(() => valuesOf(entry));
  const [values, setValues] = useState<Values>(start);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);

  // Bring the form into view and put the reader's focus on its heading (not on a field, so a
  // phone keyboard doesn't jump up before the farmer has seen the form)
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, []);

  const dirty = JSON.stringify(values) !== JSON.stringify(start);
  const change = <K extends keyof Values>(key: K, value: Values[K]) => {
    const next = { ...values, [key]: value };
    // A category of money spent doesn't belong to money in, and the other way round
    if (key === "kind" && !CATEGORIES[value as EntryKind].some((c) => c.value === next.category)) next.category = "";
    setValues(next);
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  const leave = () => {
    if (dirty && !window.confirm("Discard your changes to this entry?")) return;
    onClose({ savedId: null, changed: false });
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const { errors, input } = check(values, settlementId);
    setErrors(errors);
    setFailure(null);
    if (!input) {
      document.getElementById(`journal-entry-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    setBusy("saving");
    try {
      const { saveEntry } = await import("@/lib/client/ledger");
      const id = await saveEntry(journalId, entry?.id ?? null, input);
      onClose({ savedId: id, changed: true });
    } catch (error) {
      console.error("saveEntry failed", error);
      setFailure(failureOf(error));
      setBusy(null);
    }
  }

  async function remove() {
    if (!entry) return;
    setBusy("deleting");
    setFailure(null);
    try {
      const { deleteEntry } = await import("@/lib/client/ledger");
      await deleteEntry(journalId, entry.id);
      onClose({ savedId: null, changed: true });
    } catch (error) {
      console.error("deleteEntry failed", error);
      setFailure(failureOf(error));
      setBusy(null);
      setConfirmDelete(false);
    }
  }

  const kinds: { value: EntryKind; label: string }[] = [
    { value: "out", label: "Money spent" },
    { value: "in", label: "Money in" },
  ];

  return (
    <div ref={top} className="scroll-mt-20">
      <button type="button" onClick={leave} className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
        <span aria-hidden="true">←</span> Back to ledger
      </button>
      <h3 ref={heading} tabIndex={-1} className="mt-2 text-lg font-bold text-soil outline-none">
        {entry ? "Edit entry" : "Add entry"}
      </h3>

      <form onSubmit={submit} noValidate className="mt-3 rounded-2xl border border-line bg-surface/50 px-4 pt-4 pb-5 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-semibold text-ink">Type</legend>
            <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
              {kinds.map((k) => (
                <label
                  key={k.value}
                  className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink has-checked:border-ledger has-checked:ring-1 has-checked:ring-ledger has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf"
                >
                  <input
                    type="radio"
                    name="kind"
                    value={k.value}
                    checked={values.kind === k.value}
                    onChange={() => change("kind", k.value)}
                    className="size-4 accent-ledger"
                  />
                  {k.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Field id="entry-date" label="Date" error={errors.date}>
            {(p) => <input {...p} type="date" value={values.date} onChange={(e) => change("date", e.target.value)} className={INPUT} />}
          </Field>
          <Field id="entry-category" label={values.kind === "in" ? "From" : "For"} error={errors.category}>
            {(p) => (
              <select {...p} value={values.category} onChange={(e) => change("category", e.target.value)} className={INPUT}>
                <option value="" disabled>
                  Choose…
                </option>
                {CATEGORIES[values.kind].map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field id="entry-item" label="Item" error={errors.item} wide>
            {(p) => (
              <input
                {...p}
                type="text"
                value={values.item}
                onChange={(e) => change("item", e.target.value)}
                maxLength={LEDGER_LIMITS.item}
                placeholder={values.kind === "in" ? "Sold 42 bags at the market yard" : "Transplanting, 8 people"}
                autoComplete="off"
                className={INPUT}
              />
            )}
          </Field>
          <Field id="entry-amount" label="Amount in rupees" error={errors.amount}>
            {(p) => (
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
                  ₹
                </span>
                <input
                  {...p}
                  type="text"
                  inputMode="numeric"
                  value={values.amount}
                  onChange={(e) => change("amount", e.target.value)}
                  placeholder="4800"
                  autoComplete="off"
                  className={`${INPUT} pl-7 tabular-nums`}
                />
              </div>
            )}
          </Field>
          <Field
            id="entry-note"
            label="Your experience"
            hint={`Optional · ${values.note.length.toLocaleString("en-IN")} / ${LEDGER_LIMITS.note.toLocaleString("en-IN")}`}
            wide
          >
            {(p) => (
              <textarea
                {...p}
                rows={4}
                value={values.note}
                onChange={(e) => change("note", e.target.value)}
                maxLength={LEDGER_LIMITS.note}
                placeholder="What happened, what went wrong, what you’d do differently next time."
                className={`${INPUT} h-auto py-2.5 leading-relaxed`}
              />
            )}
          </Field>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {entry &&
              (confirmDelete ? (
                <div role="group" aria-label="Delete this entry?" className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-ink">Delete this entry?</span>
                  <button
                    type="button"
                    onClick={remove}
                    disabled={busy !== null}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-danger px-4 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-80 pointer-coarse:h-11"
                  >
                    {busy === "deleting" && <SpinnerIcon />}
                    {busy === "deleting" ? "Deleting…" : "Delete"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy !== null}
                    className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
                  >
                    Keep it
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy !== null}
                  className="cursor-pointer py-1 text-sm font-semibold text-danger underline-offset-4 hover:underline"
                >
                  Delete entry
                </button>
              ))}
          </div>
          <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={leave}
              disabled={busy !== null}
              className="cursor-pointer py-1 text-center text-sm font-semibold text-leaf underline-offset-4 hover:underline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy !== null}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-ledger px-6 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 disabled:cursor-wait disabled:opacity-80"
            >
              {busy === "saving" && <SpinnerIcon />}
              {busy === "saving" ? "Saving…" : entry ? "Save changes" : "Save entry"}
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
