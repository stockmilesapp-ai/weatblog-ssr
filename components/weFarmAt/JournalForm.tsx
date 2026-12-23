"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { FirebaseError } from "firebase/app";
import { SpinnerIcon } from "@/components/comments/icons";
import { journalPath, WE_FARM_AT_PATH } from "@/lib/weFarmAt";
import type { Viewer } from "@/lib/client/auth";
import { createJournal, LIMITS, type FarmLocation, type JournalInput } from "@/lib/client/cropJournals";

type Values = Record<"crop" | "variety" | "acres" | "startedOn" | "harvestOn" | "village" | "district" | "notes", string>;
type Errors = Partial<Record<keyof Values, string>>;

const EMPTY: Values = { crop: "", variety: "", acres: "", startedOn: "", harvestOn: "", village: "", district: "", notes: "" };

// The form is kept in this browser while the farmer types, so a lost signal or a closed tab
// doesn't lose it. One draft per account; cleared after saving.
const draftKey = (uid: string) => `weatblog-crop-journal-draft:${uid}`;
function readDraft(uid: string): Values {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(uid)) ?? "null");
    return saved && typeof saved === "object" ? { ...EMPTY, ...saved } : EMPTY;
  } catch {
    return EMPTY;
  }
}
function writeDraft(uid: string, values: Values | null) {
  try {
    if (values) localStorage.setItem(draftKey(uid), JSON.stringify(values));
    else localStorage.removeItem(draftKey(uid));
  } catch {
    // Storage may be full or off: the form still works, it just isn't kept
  }
}

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** The same checks as the rules, with messages a farmer can act on */
function check(v: Values): { errors: Errors; input: JournalInput | null } {
  const t = (s: string) => s.trim();
  const errors: Errors = {};
  if (!t(v.crop)) errors.crop = "Enter the crop, for example Paddy.";
  const acres = Number(v.acres.replace(",", "."));
  if (!v.acres.trim() || !Number.isFinite(acres) || acres <= 0) errors.acres = "Enter the area in acres, for example 2.5.";
  else if (acres > LIMITS.maxAcres) errors.acres = `Enter ${LIMITS.maxAcres.toLocaleString("en-IN")} acres or less.`;
  if (!DAY.test(v.startedOn)) errors.startedOn = "Choose the day you started.";
  if (!DAY.test(v.harvestOn)) errors.harvestOn = "Choose the day you expect the crop to end.";
  else if (DAY.test(v.startedOn) && v.harvestOn < v.startedOn) errors.harvestOn = "The end of the crop can’t be before the start.";
  if (!t(v.village)) errors.village = "Enter your village.";
  if (!t(v.district)) errors.district = "Enter your district.";
  if (Object.keys(errors).length) return { errors, input: null };
  return {
    errors,
    input: {
      crop: t(v.crop),
      variety: t(v.variety),
      acres: Math.round(acres * 100) / 100,
      startedOn: v.startedOn,
      harvestOn: v.harvestOn,
      village: t(v.village),
      district: t(v.district),
      notes: t(v.notes),
    },
  };
}

type Place = { state: "none" } | { state: "finding" } | { state: "saved"; at: FarmLocation } | { state: "failed"; message: string };

/** The crop form on /we-farm-at/new, for a signed-in farmer */
export function JournalForm({ viewer }: { viewer: Viewer }) {
  const [values, setValues] = useState<Values>(() => readDraft(viewer.uid));
  const [errors, setErrors] = useState<Errors>({});
  const [place, setPlace] = useState<Place>({ state: "none" });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ id: string; crop: string } | null>(null);

  const change = (key: keyof Values) => (value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    writeDraft(viewer.uid, next);
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  function findMe() {
    if (!("geolocation" in navigator)) {
      setPlace({ state: "failed", message: "This browser can’t share a location." });
      return;
    }
    setPlace({ state: "finding" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setPlace({
          state: "saved",
          at: {
            lat: Math.round(coords.latitude * 1e6) / 1e6,
            lng: Math.round(coords.longitude * 1e6) / 1e6,
            accuracy: Math.min(Math.round(coords.accuracy), 100000),
          },
        }),
      (error) =>
        setPlace({
          state: "failed",
          message:
            error.code === error.PERMISSION_DENIED
              ? "Location is blocked. Allow it for this site in your browser settings, or skip it."
              : "Couldn’t find your location. Try again outside, or skip it.",
        }),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const { errors, input } = check(values);
    setErrors(errors);
    setFailure(null);
    if (!input) {
      // Move to the first field that needs fixing
      const first = Object.keys(errors)[0];
      document.getElementById(`journal-${first}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const id = await createJournal(viewer, input, place.state === "saved" ? place.at : null);
      writeDraft(viewer.uid, null);
      setSaved({ id, crop: input.crop });
    } catch (error) {
      console.error("createJournal failed", error);
      setFailure(
        error instanceof FirebaseError && error.code === "permission-denied"
          ? "Your journal couldn’t be saved. Sign out, sign in again and try once more."
          : "Couldn’t reach the server. Check your connection and try again. Your answers are kept here.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <div role="status" className="rounded-2xl border border-line bg-surface px-5 py-8 text-center">
        <p className="text-lg font-bold text-soil">Your {saved.crop} journal is saved</p>
        <p className="mt-1 text-sm text-muted">It shows in the Crop journals list on We Farm At within a minute.</p>
        <Link
          href={journalPath(saved.id)}
          className="mt-5 inline-flex h-11 items-center rounded-lg bg-ledger px-5 text-sm font-bold text-on-ledger no-underline hover:bg-ledger-hover active:bg-ledger-press"
        >
          Open your journal
        </Link>
        <Link href={WE_FARM_AT_PATH} className="mt-3 block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
          <span aria-hidden="true">←</span> Back to We Farm At
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <Group title="The crop">
        <Field id="crop" label="Crop" error={errors.crop}>
          {(p) => <input {...p} type="text" value={values.crop} onChange={(e) => change("crop")(e.target.value)} maxLength={LIMITS.crop} placeholder="Paddy" autoComplete="off" className={INPUT} />}
        </Field>
        <Field id="variety" label="Variety" hint="Optional" error={errors.variety}>
          {(p) => <input {...p} type="text" value={values.variety} onChange={(e) => change("variety")(e.target.value)} maxLength={LIMITS.variety} placeholder="BPT 5204" autoComplete="off" className={INPUT} />}
        </Field>
        <Field id="acres" label="Area in acres" error={errors.acres}>
          {(p) => <input {...p} type="text" inputMode="decimal" value={values.acres} onChange={(e) => change("acres")(e.target.value)} placeholder="2.5" autoComplete="off" className={INPUT} />}
        </Field>
      </Group>

      <Group title="Dates">
        <Field id="startedOn" label="Started on" error={errors.startedOn}>
          {(p) => <input {...p} type="date" value={values.startedOn} onChange={(e) => change("startedOn")(e.target.value)} className={INPUT} />}
        </Field>
        <Field id="harvestOn" label="Expected end of crop" error={errors.harvestOn}>
          {(p) => <input {...p} type="date" value={values.harvestOn} min={values.startedOn || undefined} onChange={(e) => change("harvestOn")(e.target.value)} className={INPUT} />}
        </Field>
      </Group>

      <Group title="Where" note="Readers see your village and district only.">
        <Field id="village" label="Village" error={errors.village}>
          {(p) => <input {...p} type="text" value={values.village} onChange={(e) => change("village")(e.target.value)} maxLength={LIMITS.village} autoComplete="address-level3" className={INPUT} />}
        </Field>
        <Field id="district" label="District" error={errors.district}>
          {(p) => <input {...p} type="text" value={values.district} onChange={(e) => change("district")(e.target.value)} maxLength={LIMITS.district} autoComplete="address-level2" className={INPUT} />}
        </Field>
        <div className="sm:col-span-2">
          <p className="text-sm font-semibold text-ink">
            Exact farm location <span className="font-normal text-muted">(optional, only you can see it)</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {place.state === "saved" ? (
              <>
                <span className="text-sm text-ink">Location saved (±{place.at.accuracy.toLocaleString("en-IN")} m)</span>
                <button type="button" onClick={() => setPlace({ state: "none" })} className="cursor-pointer text-sm font-semibold text-leaf underline-offset-4 hover:underline">
                  Remove
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={findMe}
                disabled={place.state === "finding"}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-soil hover:border-leaf disabled:cursor-wait pointer-coarse:h-11"
              >
                {place.state === "finding" ? <SpinnerIcon /> : <PinIcon />}
                {place.state === "finding" ? "Finding you…" : "Use my location"}
              </button>
            )}
          </div>
          {place.state === "failed" && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {place.message}
            </p>
          )}
        </div>
      </Group>

      <Group title="Notes">
        <Field id="notes" label="About this crop" hint={`${values.notes.length.toLocaleString("en-IN")} / ${LIMITS.notes.toLocaleString("en-IN")}`} wide>
          {(p) => (
            <textarea
              {...p}
              rows={4}
              value={values.notes}
              onChange={(e) => change("notes")(e.target.value)}
              maxLength={LIMITS.notes}
              placeholder="Soil, water source, seed, anything you want other farmers to know."
              className={`${INPUT} h-auto py-2.5 leading-relaxed`}
            />
          )}
        </Field>
      </Group>

      <div className="flex flex-col items-stretch gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link href={WE_FARM_AT_PATH} className="py-1 text-center text-sm font-semibold text-leaf underline-offset-4 hover:underline">
          Cancel
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-ledger px-6 text-sm font-bold text-on-ledger transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 disabled:cursor-wait disabled:opacity-80"
        >
          {saving && <SpinnerIcon />}
          {saving ? "Saving…" : "Save journal"}
        </button>
      </div>
      {failure && (
        <p role="alert" className="text-sm text-danger sm:text-right">
          {failure}
        </p>
      )}
    </form>
  );
}

export const INPUT =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink placeholder:text-muted/70 focus:border-leaf aria-invalid:border-danger";

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-surface/50 px-4 pt-3 pb-5 sm:px-6">
      <legend className="px-1 text-base font-bold text-soil">{title}</legend>
      {note && <p className="-mt-1 mb-3 text-sm text-muted">{note}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

type FieldProps = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

export function Field({
  id,
  label,
  hint,
  error,
  wide,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  wide?: boolean;
  children: (props: FieldProps) => ReactNode;
}) {
  const errorId = useId();
  const fieldId = `journal-${id}`;
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={fieldId} className="text-sm font-semibold text-ink">
          {label}
        </label>
        {hint && <span className="text-xs text-muted tabular-nums">{hint}</span>}
      </div>
      {children({ id: fieldId, ...(error ? { "aria-invalid": true, "aria-describedby": errorId } : {}) })}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}
