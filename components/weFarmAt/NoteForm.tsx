"use client";

import { useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { SpinnerIcon } from "@/components/comments/icons";
import { NOTE_LIMITS, type JournalNote, type NoteInput } from "@/lib/notes";
import { Field, INPUT } from "./JournalForm";

type Values = { notedOn: string; text: string };
type Errors = Partial<Record<keyof Values, string>>;

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Today in the farmer's own time zone, as "2026-08-14" */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The same checks as the rules, with messages a farmer can act on */
function check(v: Values, imageIds: string[]): { errors: Errors; input: NoteInput | null } {
  const errors: Errors = {};
  if (!DAY.test(v.notedOn)) errors.notedOn = "Choose the day.";
  const text = v.text.trim();
  if (!text && !imageIds.length) errors.text = "Write what you saw or did, for example First flowers on the east rows.";
  else if (text.length > NOTE_LIMITS.text) errors.text = `Keep it to ${NOTE_LIMITS.text.toLocaleString("en-IN")} characters.`;
  if (Object.keys(errors).length) return { errors, input: null };
  return { errors, input: { notedOn: v.notedOn, text, imageIds } };
}

const failureOf = (error: unknown) =>
  error instanceof FirebaseError && error.code === "permission-denied"
    ? "This couldn’t be saved. Sign out, sign in again and try once more."
    : "Couldn’t reach the server. Check your connection and try again.";

/**
 * Add or edit one field note. It takes the timeline's place; "Back to notes" and Cancel ask first
 * when something was changed.
 */
export function NoteForm({
  journalId,
  note,
  onClose,
}: {
  journalId: string;
  note: JournalNote | null;
  /** savedId: the note to show opened in the timeline; null when nothing was saved */
  onClose: (result: { savedId: string | null; changed: boolean }) => void;
}) {
  const [start] = useState<Values>(() => (note ? { notedOn: note.notedOn, text: note.text } : { notedOn: today(), text: "" }));
  const [values, setValues] = useState<Values>(start);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);
  // Photos come in F3; a note's existing ones are kept as they are
  const imageIds = note?.imageIds ?? [];

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, []);

  const dirty = values.notedOn !== start.notedOn || values.text !== start.text;
  const change = (key: keyof Values, value: string) => {
    setValues({ ...values, [key]: value });
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  const leave = () => {
    if (dirty && !window.confirm("Discard your changes to this note?")) return;
    onClose({ savedId: null, changed: false });
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const { errors, input } = check(values, imageIds);
    setErrors(errors);
    setFailure(null);
    if (!input) {
      document.getElementById(`journal-note-${Object.keys(errors)[0] === "notedOn" ? "date" : "text"}`)?.focus();
      return;
    }
    setBusy("saving");
    try {
      const { saveNote } = await import("@/lib/client/notes");
      const id = await saveNote(journalId, note?.id ?? null, input);
      onClose({ savedId: id, changed: true });
    } catch (error) {
      console.error("saveNote failed", error);
      setFailure(failureOf(error));
      setBusy(null);
    }
  }

  async function remove() {
    if (!note) return;
    setBusy("deleting");
    setFailure(null);
    try {
      const { deleteNote } = await import("@/lib/client/notes");
      await deleteNote(journalId, note.id);
      onClose({ savedId: null, changed: true });
    } catch (error) {
      console.error("deleteNote failed", error);
      setFailure(failureOf(error));
      setBusy(null);
      setConfirmDelete(false);
    }
  }

  return (
    <div ref={top} className="scroll-mt-20">
      <button type="button" onClick={leave} className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
        <span aria-hidden="true">←</span> Back to notes
      </button>
      <h3 ref={heading} tabIndex={-1} className="mt-2 text-lg font-bold text-soil outline-none">
        {note ? "Edit note" : "Add note"}
      </h3>

      <form onSubmit={submit} noValidate className="mt-3 rounded-2xl border border-line bg-surface/50 px-4 pt-4 pb-5 sm:px-6">
        <div className="grid gap-4">
          <div className="sm:max-w-56">
            <Field id="note-date" label="Date" error={errors.notedOn}>
              {(p) => <input {...p} type="date" value={values.notedOn} onChange={(e) => change("notedOn", e.target.value)} className={INPUT} />}
            </Field>
          </div>
          <Field
            id="note-text"
            label="Note"
            hint={`${values.text.length.toLocaleString("en-IN")} / ${NOTE_LIMITS.text.toLocaleString("en-IN")}`}
            error={errors.text}
          >
            {(p) => (
              <textarea
                {...p}
                rows={7}
                value={values.text}
                onChange={(e) => change("text", e.target.value)}
                maxLength={NOTE_LIMITS.text}
                placeholder={"First flowers on the east rows.\nThe first line shows in the timeline; write the rest under it."}
                className={`${INPUT} h-auto py-2.5 leading-relaxed`}
              />
            )}
          </Field>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {note &&
              (confirmDelete ? (
                <div role="group" aria-label="Delete this note?" className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-ink">Delete this note?</span>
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
                  Delete note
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
              {busy === "saving" ? "Saving…" : note ? "Save changes" : "Save note"}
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
