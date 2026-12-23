"use client";

import { useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { SpinnerIcon } from "@/components/comments/icons";
import { NOTE_LIMITS, photoUrl, type JournalNote, type NoteInput } from "@/lib/notes";
import { CameraIcon, XIcon } from "./icons";
import { Field, INPUT } from "./JournalForm";

type Values = { notedOn: string; text: string };
type Errors = Partial<Record<keyof Values | "photos", string>>;
/** A photo in the form: saved in the note already, uploaded just now, or still uploading */
type Photo = { key: string; id: string | null; preview: string | null; status: "ready" | "uploading" };

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_FILE_MB = 25;

/** Today in the farmer's own time zone, as "2026-08-14" */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A 20-character id like Firestore's own, so a new note's photos can name it before it is saved */
function autoId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** The same checks as the rules, with messages a farmer can act on */
function check(v: Values, imageIds: string[]): { errors: Errors; input: NoteInput | null } {
  const errors: Errors = {};
  if (!DAY.test(v.notedOn)) errors.notedOn = "Choose the day.";
  const text = v.text.trim();
  if (!text && !imageIds.length) errors.text = "Write what you saw or did, or add a photo.";
  else if (text.length > NOTE_LIMITS.text) errors.text = `Keep it to ${NOTE_LIMITS.text.toLocaleString("en-IN")} characters.`;
  if (Object.keys(errors).length) return { errors, input: null };
  return { errors, input: { notedOn: v.notedOn, text, imageIds } };
}

const failureOf = (error: unknown) =>
  error instanceof FirebaseError && error.code === "permission-denied"
    ? "This couldn’t be saved. Sign out, sign in again and try once more."
    : "Couldn’t reach the server. Check your connection and try again.";

/**
 * Add or edit one field note, with up to four photos. It takes the timeline's place; "Back to
 * notes" and Cancel ask first when something was changed. A picked photo is shrunk and saved at
 * once; one that never makes it into a saved note (the form is cancelled, or it is taken out
 * again) is deleted.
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
  const [noteId] = useState(() => note?.id ?? autoId());
  const [start] = useState<Values>(() => (note ? { notedOn: note.notedOn, text: note.text } : { notedOn: today(), text: "" }));
  const [values, setValues] = useState<Values>(start);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (note?.imageIds ?? []).map((id) => ({ key: id, id, preview: photoUrl(journalId, id, true), status: "ready" })),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  // Photos uploaded while this form was open: deleted again unless the note is saved with them
  const uploaded = useRef<Set<string>>(new Set());

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, []);

  const saved = note?.imageIds ?? [];
  const readyIds = photos.flatMap((p) => (p.status === "ready" && p.id ? [p.id] : []));
  const uploading = photos.some((p) => p.status === "uploading");
  const dirty =
    values.notedOn !== start.notedOn || values.text !== start.text || uploading || readyIds.join() !== saved.join();

  const change = (key: keyof Values, value: string) => {
    setValues({ ...values, [key]: value });
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  const discard = async (ids: string[]) => {
    if (!ids.length) return;
    try {
      const { discardPhotos } = await import("@/lib/client/notes");
      await discardPhotos(journalId, ids);
    } catch (error) {
      console.error("discardPhotos failed", error); // left over in Firestore; nothing shows it
    }
  };

  async function pick(files: File[]) {
    const room = NOTE_LIMITS.images - photos.length;
    const images = files.filter((f) => f.type.startsWith("image/"));
    const fitting = images.filter((f) => f.size <= MAX_FILE_MB * 1024 * 1024);
    const accepted = fitting.slice(0, Math.max(0, room));
    const problems = [
      images.length < files.length && "Only photos can be added.",
      fitting.length < images.length && `Photos must be ${MAX_FILE_MB} MB or smaller.`,
      fitting.length > accepted.length && `A note can have up to ${NOTE_LIMITS.images} photos.`,
    ].filter(Boolean);
    setErrors((e) => ({ ...e, photos: problems.join(" ") || undefined, text: accepted.length ? undefined : e.text }));
    if (!accepted.length) return;

    const keys = accepted.map(() => autoId());
    setPhotos((prev) => [...prev, ...keys.map((key) => ({ key, id: null, preview: null, status: "uploading" as const }))]);
    const { uploadPhoto } = await import("@/lib/client/notes");
    await Promise.all(
      accepted.map(async (file, i) => {
        try {
          const { id, preview } = await uploadPhoto(journalId, noteId, file);
          uploaded.current.add(id);
          setPhotos((prev) => prev.map((p) => (p.key === keys[i] ? { ...p, id, preview, status: "ready" } : p)));
        } catch (error) {
          console.error("uploadPhoto failed", error);
          setPhotos((prev) => prev.filter((p) => p.key !== keys[i]));
          const heic = error instanceof Error && /HEIC|format/i.test(error.message);
          setErrors((e) => ({
            ...e,
            photos: heic
              ? "This photo’s format can’t be read here. Take it again, or save it as JPEG."
              : "A photo couldn’t be saved. Check your connection and try again.",
          }));
        }
      }),
    );
  }

  const takeOut = (photo: Photo) => {
    setPhotos((prev) => prev.filter((p) => p.key !== photo.key));
    // One uploaded just now isn't in any saved note: delete it now. A saved one goes when the note is saved.
    if (photo.id && uploaded.current.has(photo.id)) {
      uploaded.current.delete(photo.id);
      void discard([photo.id]);
    }
  };

  const leave = () => {
    if (dirty && !window.confirm("Discard your changes to this note?")) return;
    void discard([...uploaded.current]);
    onClose({ savedId: null, changed: false });
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (uploading) {
      setErrors((e) => ({ ...e, photos: "Wait for the photos to finish saving." }));
      return;
    }
    const { errors, input } = check(values, readyIds);
    setErrors(errors);
    setFailure(null);
    if (!input) {
      document.getElementById(`journal-note-${errors.notedOn ? "date" : "text"}`)?.focus();
      return;
    }
    setBusy("saving");
    try {
      const { saveNote } = await import("@/lib/client/notes");
      await saveNote(journalId, noteId, !note, input, saved.filter((id) => !readyIds.includes(id)));
      uploaded.current.clear();
      onClose({ savedId: noteId, changed: true });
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
      await deleteNote(journalId, note);
      void discard([...uploaded.current]);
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
                rows={6}
                value={values.text}
                onChange={(e) => change("text", e.target.value)}
                maxLength={NOTE_LIMITS.text}
                placeholder={"First flowers on the east rows.\nThe first line shows in the timeline; write the rest under it."}
                className={`${INPUT} h-auto py-2.5 leading-relaxed`}
              />
            )}
          </Field>

          <fieldset aria-describedby={errors.photos ? "note-photos-error" : undefined}>
            <legend className="mb-1.5 flex w-full items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-ink">Photos</span>
              <span className="text-xs text-muted tabular-nums">
                Optional · {photos.length} / {NOTE_LIMITS.images}
              </span>
            </legend>
            <ul className="flex flex-wrap gap-3">
              {photos.map((p, i) => (
                <li key={p.key} className="relative size-24 overflow-hidden rounded-lg border border-line bg-paper sm:size-28">
                  {p.preview && (
                    // eslint-disable-next-line @next/next/no-img-element -- a blob: preview or the site's own photo route
                    <img src={p.preview} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                  )}
                  {p.status === "uploading" ? (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-xs text-muted">
                      <SpinnerIcon />
                      Saving…
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => takeOut(p)}
                      disabled={busy !== null}
                      aria-label={`Take out photo ${i + 1}`}
                      className="absolute top-1 right-1 inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-ink/70 text-paper hover:bg-ink pointer-coarse:size-9"
                    >
                      <XIcon />
                    </button>
                  )}
                </li>
              ))}
              {photos.length < NOTE_LIMITS.images && (
                <li>
                  <button
                    type="button"
                    onClick={() => picker.current?.click()}
                    disabled={busy !== null}
                    className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-muted/70 text-sm font-semibold text-leaf hover:border-leaf hover:bg-paper/60 sm:size-28"
                  >
                    <CameraIcon className="size-6" />
                    Add photos
                  </button>
                </li>
              )}
            </ul>
            <input
              ref={picker}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void pick(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            {errors.photos && (
              <p id="note-photos-error" role="alert" className="mt-1.5 text-sm text-danger">
                {errors.photos}
              </p>
            )}
          </fieldset>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {note &&
              (confirmDelete ? (
                <div role="group" aria-label="Delete this note?" className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-ink">Delete this note{saved.length ? " and its photos" : ""}?</span>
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
