// The owner's side of a crop journal's ledger, in the browser. Imported only when the owner opens
// their journal, so readers never download Firestore for it. The rules allow these writes to the
// journal's owner only, and check every field again.
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { byDate, byRound, toEntry, toRound, type EntryInput, type LedgerEntry, type Round, type RoundInput } from "@/lib/ledger";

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

const rounds = (journalId: string) => collection(db, "cropJournals", journalId, "settlements");

/** Every round, fresh from Firestore */
export async function listRounds(journalId: string): Promise<Round[]> {
  const snap = await getDocs(rounds(journalId));
  return snap.docs.flatMap((d) => toRound(d.id, d.data()) ?? []).sort(byRound);
}

/**
 * Settles a new round (id null) or saves changes to one, and in the same batch tags `add` entries
 * to it and moves `remove` entries back to the open round: all of it is saved, or none.
 */
export async function saveRound(
  journalId: string,
  id: string | null,
  input: RoundInput,
  add: string[],
  remove: string[],
): Promise<string> {
  const ref = id ? doc(rounds(journalId), id) : doc(rounds(journalId));
  const batch = writeBatch(db);
  if (id) batch.update(ref, { ...input, updatedAt: serverTimestamp() });
  else batch.set(ref, { ...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  for (const e of add) batch.update(doc(entries(journalId), e), { settlementId: ref.id, updatedAt: serverTimestamp() });
  for (const e of remove) batch.update(doc(entries(journalId), e), { settlementId: "", updatedAt: serverTimestamp() });
  await batch.commit();
  return ref.id;
}

/** Ends the crop with this round, or reopens it */
export async function setFinal(journalId: string, id: string, final: boolean) {
  await updateDoc(doc(rounds(journalId), id), { final, updatedAt: serverTimestamp() });
}

/** Undoes a round: its entries go back to the open round, in the same batch */
export async function undoRound(journalId: string, id: string, entryIds: string[]) {
  const batch = writeBatch(db);
  for (const e of entryIds) batch.update(doc(entries(journalId), e), { settlementId: "", updatedAt: serverTimestamp() });
  batch.delete(doc(rounds(journalId), id));
  await batch.commit();
}
