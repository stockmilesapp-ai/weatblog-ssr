import "server-only";
import { cacheLife } from "next/cache";
import { getDocument, listDocuments, queryNewest, type Doc } from "./firestore";
import { byDate, toEntry, type LedgerEntry } from "./ledger";
import { POST_LIFE } from "./posts";

// We Farm At crop journals, read on the server as a signed-out visitor (the rules make them
// public; the exact location in private/location never is). Saved in lib/client/cropJournals.ts.

export type CropJournal = {
  id: string;
  ownerUid: string;
  ownerName: string;
  ownerPhoto: string | null;
  crop: string;
  variety: string;
  acres: number;
  /** "2026-06-15" */
  startedOn: string;
  harvestOn: string;
  village: string;
  district: string;
  notes: string;
  status: "growing" | "harvested";
  createdAt: string | null;
};

const str = (value: unknown) => (typeof value === "string" ? value : "");

function toJournal({ id, data }: Doc): CropJournal | null {
  const acres = typeof data.acres === "number" ? data.acres : NaN;
  if (!str(data.crop) || !(acres > 0)) return null;
  return {
    id,
    ownerUid: str(data.ownerUid),
    ownerName: str(data.ownerName) || "A farmer",
    ownerPhoto: str(data.ownerPhoto) || null,
    crop: str(data.crop),
    variety: str(data.variety),
    acres,
    startedOn: str(data.startedOn),
    harvestOn: str(data.harvestOn),
    village: str(data.village),
    district: str(data.district),
    notes: str(data.notes),
    status: data.status === "harvested" ? "harvested" : "growing",
    createdAt: str(data.createdAt) || null,
  };
}

/** The newest journals, for the We Farm At page. Cached like posts: a new one shows within a minute. */
export async function getJournals(limit = 100): Promise<CropJournal[]> {
  "use cache";
  cacheLife(POST_LIFE);
  return (await queryNewest("cropJournals", "createdAt", limit)).flatMap((doc) => toJournal(doc) ?? []);
}

/** One journal, or null when it doesn't exist */
export async function getJournal(id: string): Promise<CropJournal | null> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(id)) return null;
  const doc = await getDocument(`cropJournals/${id}`);
  return doc ? toJournal(doc) : null;
}

/** The journal's ledger, oldest first. Cached like the journal: readers see a new entry within a minute. */
export async function getEntries(journalId: string): Promise<LedgerEntry[]> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(journalId)) return [];
  const docs = await listDocuments(`cropJournals/${journalId}/entries`, 300);
  return docs.flatMap(({ id, data }) => toEntry(id, data) ?? []).sort(byDate);
}

export { acresLabel, formatDay } from "./weFarmAt";
