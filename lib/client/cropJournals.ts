// We Farm At crop journals, saved from the browser. The rules (firestore.rules, cropJournals)
// check every field again, with the same limits as here.
//   cropJournals/{id}                  everyone reads it; only the owner changes it
//   cropJournals/{id}/private/location the exact farm, for the owner only
import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import type { Viewer } from "@/lib/client/auth";

export const LIMITS = { crop: 60, variety: 60, village: 60, district: 60, notes: 2000, maxAcres: 1000 } as const;

export type JournalInput = {
  crop: string;
  variety: string;
  acres: number;
  /** "2026-06-15" */
  startedOn: string;
  harvestOn: string;
  village: string;
  district: string;
  notes: string;
};

export type FarmLocation = { lat: number; lng: number; accuracy: number };

/**
 * Saves a new journal, and its exact location when the farmer gave one, in one batch: both are
 * saved or neither. Name and photo are the ones from the Google sign-in, as the rules require.
 * Returns the new journal's id.
 */
export async function createJournal(viewer: Viewer, input: JournalInput, location: FarmLocation | null): Promise<string> {
  const ref = doc(collection(db, "cropJournals"));
  const batch = writeBatch(db);
  batch.set(ref, {
    ownerUid: viewer.uid,
    ownerName: viewer.name,
    ownerPhoto: viewer.photo,
    ...input,
    status: "growing",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if (location) batch.set(doc(ref, "private", "location"), { ...location, savedAt: serverTimestamp() });
  await batch.commit();
  return ref.id;
}
