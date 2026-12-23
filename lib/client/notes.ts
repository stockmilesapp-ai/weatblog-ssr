// The owner's side of a crop journal's field notes, in the browser. Imported only when the owner
// opens their journal. The rules allow these writes to the journal's owner only.
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { byNewest, toNote, type JournalNote, type NoteInput } from "@/lib/notes";

const notes = (journalId: string) => collection(db, "cropJournals", journalId, "notes");

/** Every note, fresh from Firestore (the page's copy can be a minute old) */
export async function listNotes(journalId: string): Promise<JournalNote[]> {
  const snap = await getDocs(notes(journalId));
  return snap.docs.flatMap((d) => toNote(d.id, d.data()) ?? []).sort(byNewest);
}

/** Adds a note, or replaces an existing one's fields. Returns its id. */
export async function saveNote(journalId: string, id: string | null, input: NoteInput): Promise<string> {
  if (id) {
    await updateDoc(doc(notes(journalId), id), { ...input, updatedAt: serverTimestamp() });
    return id;
  }
  const ref = doc(notes(journalId));
  await setDoc(ref, { ...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

export async function deleteNote(journalId: string, id: string) {
  await deleteDoc(doc(notes(journalId), id));
}
