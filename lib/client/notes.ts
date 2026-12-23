// The owner's side of a crop journal's field notes, in the browser. Imported only when the owner
// opens their journal. The rules allow these writes to the journal's owner only.
//
// Photos are stored in Firestore as bytes (no Storage), like the blog's own images:
//   cropJournals/{id}/noteImages/{photoId}     full, longest side up to 1600px
//   cropJournals/{id}/noteImages/{photoId}_sm  small, 400px (the timeline)
// A photo is saved as soon as it is picked; the note lists it when the note is saved.
import { Bytes, collection, doc, getDocs, serverTimestamp, writeBatch } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { resizeImage } from "@/lib/client/resizeImage";
import { byNewest, smallPhotoId, toNote, type JournalNote, type NoteInput } from "@/lib/notes";

const notes = (journalId: string) => collection(db, "cropJournals", journalId, "notes");
const photos = (journalId: string) => collection(db, "cropJournals", journalId, "noteImages");

/** Every note, fresh from Firestore (the page's copy can be a minute old) */
export async function listNotes(journalId: string): Promise<JournalNote[]> {
  const snap = await getDocs(notes(journalId));
  return snap.docs.flatMap((d) => toNote(d.id, d.data()) ?? []).sort(byNewest);
}

/** A new note's id, made in the browser, so its photos can name it before it is saved */
export const newNoteId = (journalId: string) => doc(notes(journalId)).id;

/**
 * Adds the note (isNew) or replaces its fields, and in the same batch deletes the photos the
 * farmer took out of it: all of it is saved, or none.
 */
export async function saveNote(journalId: string, id: string, isNew: boolean, input: NoteInput, removedPhotos: string[] = []) {
  const batch = writeBatch(db);
  const ref = doc(notes(journalId), id);
  if (isNew) batch.set(ref, { ...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  else batch.update(ref, { ...input, updatedAt: serverTimestamp() });
  for (const p of removedPhotos) deletePhoto(batch, journalId, p);
  await batch.commit();
}

/** Deletes the note and its photos in one batch */
export async function deleteNote(journalId: string, note: JournalNote) {
  const batch = writeBatch(db);
  batch.delete(doc(notes(journalId), note.id));
  for (const p of note.imageIds) deletePhoto(batch, journalId, p);
  await batch.commit();
}

export type UploadedPhoto = { id: string; preview: string };

const toBytes = async (blob: Blob) => Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));

/** Shrinks a picked photo in the browser and saves both sizes. Returns its id and a local preview. */
export async function uploadPhoto(journalId: string, noteId: string, file: File): Promise<UploadedPhoto> {
  const resized = await resizeImage(file);
  const [full, small] = await Promise.all([toBytes(resized.full), toBytes(resized.small)]);
  const id = doc(photos(journalId)).id;
  const common = { noteId, mime: resized.mime, createdAt: serverTimestamp() };
  const batch = writeBatch(db);
  batch.set(doc(photos(journalId), id), { ...common, variant: "full", width: resized.width, height: resized.height, bytes: full });
  batch.set(doc(photos(journalId), smallPhotoId(id)), { ...common, variant: "small", bytes: small });
  await batch.commit();
  return { id, preview: URL.createObjectURL(resized.small) };
}

/** Deletes photos that were picked but never saved in a note (the form was cancelled) */
export async function discardPhotos(journalId: string, ids: string[]) {
  if (!ids.length) return;
  const batch = writeBatch(db);
  for (const p of ids) deletePhoto(batch, journalId, p);
  await batch.commit();
}

function deletePhoto(batch: ReturnType<typeof writeBatch>, journalId: string, id: string) {
  batch.delete(doc(photos(journalId), id));
  batch.delete(doc(photos(journalId), smallPhotoId(id)));
}
