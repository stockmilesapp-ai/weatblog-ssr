// The owner's side of a crop journal's ledger, in the browser. Imported only when the owner opens
// their journal, so readers never download Firestore for it. The rules allow these writes to the
// journal's owner only, and check every field again.
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { byDate, toEntry, type EntryInput, type LedgerEntry } from "@/lib/ledger";

const entries = (journalId: string) => collection(db, "cropJournals", journalId, "entries");

/** Every entry, fresh from Firestore (the page's copy can be a minute old) */
export async function listEntries(journalId: string): Promise<LedgerEntry[]> {
  const snap = await getDocs(entries(journalId));
  return snap.docs.flatMap((d) => toEntry(d.id, d.data()) ?? []).sort(byDate);
}

/** Adds an entry, or replaces an existing one's fields. Returns its id. */
export async function saveEntry(journalId: string, id: string | null, input: EntryInput): Promise<string> {
  if (id) {
    await updateDoc(doc(entries(journalId), id), { ...input, updatedAt: serverTimestamp() });
    return id;
  }
  const ref = doc(entries(journalId));
  await setDoc(ref, { ...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

export async function deleteEntry(journalId: string, id: string) {
  await deleteDoc(doc(entries(journalId), id));
}
