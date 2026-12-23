// A crop journal's field notes: what the farmer saw or did on a day, with or without money.
// Shared by the server page and the owner's form. The rules (firestore.rules,
// cropJournals/{id}/notes) check the same limits.
import type { Round } from "./ledger";

export type JournalNote = {
  id: string;
  /** "2026-08-14" */
  notedOn: string;
  text: string;
  /** Photos in noteImages, in the order shown */
  imageIds: string[];
};

export type NoteInput = Omit<JournalNote, "id">;

export const NOTE_LIMITS = { text: 4000, images: 4 } as const;

export function toNote(id: string, data: Record<string, unknown>): JournalNote | null {
  if (typeof data.notedOn !== "string") return null;
  const text = typeof data.text === "string" ? data.text : "";
  const imageIds = Array.isArray(data.imageIds) ? data.imageIds.filter((i): i is string => typeof i === "string") : [];
  if (!text && !imageIds.length) return null;
  return { id, notedOn: data.notedOn, text, imageIds };
}

/** A photo's small copy (400px) is saved beside it as {id}_sm */
export const smallPhotoId = (id: string) => `${id}_sm`;

/** Where the site serves a note's photo (from Firestore bytes, cached by the CDN) */
export const photoUrl = (journalId: string, id: string, small = false) =>
  `/img/note/${journalId}/${small ? smallPhotoId(id) : id}`;

/** Newest first: the timeline starts with what happened last */
export const byNewest = (a: JournalNote, b: JournalNote) => b.notedOn.localeCompare(a.notedOn) || b.id.localeCompare(a.id);

/** The note's first line, for the closed timeline item */
export const firstLine = (text: string) => text.trim().split("\n")[0]?.trim() ?? "";

/**
 * The round a day fell in: the first round settled on or after it, or null for the open round
 * (and for days after the last round). Notes aren't tagged to rounds; this only places them.
 */
export function roundOfDay(day: string, rounds: Round[]): Round | null {
  return [...rounds].sort((a, b) => a.settledOn.localeCompare(b.settledOn) || a.round - b.round).find((r) => r.settledOn >= day) ?? null;
}
