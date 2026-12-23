import "server-only";
import { cacheLife } from "next/cache";
import { getDocument, getDocuments, listDocuments, queryNewest, type Doc } from "./firestore";
import { byDate, phaseOf, todayInIndia, toEntry, toSettlement, type LedgerEntry, type Phase, type Settlement } from "./ledger";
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
  /** Growing, Completed or Settled, as of when the page was built (it is rebuilt every minute) */
  phase: Phase;
  createdAt: string | null;
};

const str = (value: unknown) => (typeof value === "string" ? value : "");

function toJournal({ id, data }: Doc, today: string, settled: boolean): CropJournal | null {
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
    phase: phaseOf(str(data.harvestOn), today, settled),
    createdAt: str(data.createdAt) || null,
  };
}

/** The newest journals, for the We Farm At page. Cached like posts: a new one shows within a minute. */
export async function getJournals(limit = 100): Promise<CropJournal[]> {
  "use cache";
  cacheLife(POST_LIFE);
  const docs = await queryNewest("cropJournals", "createdAt", limit);
  // Which of them are settled: one request for all their settlements
  const settled = new Set(
    (await getDocuments(docs.map((d) => `cropJournals/${d.id}/settlement/main`))).map((s) => s.path?.split("/")[1]),
  );
  const today = todayInIndia();
  return docs.flatMap((doc) => toJournal(doc, today, settled.has(doc.id)) ?? []);
}

/** One journal, or null when it doesn't exist */
export async function getJournal(id: string): Promise<CropJournal | null> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(id)) return null;
  const [doc, settlement] = await Promise.all([getDocument(`cropJournals/${id}`), getSettlement(id)]);
  return doc ? toJournal(doc, todayInIndia(), !!settlement) : null;
}

/** How the season ended, or null while it isn't settled */
export async function getSettlement(journalId: string): Promise<Settlement | null> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(journalId)) return null;
  const doc = await getDocument(`cropJournals/${journalId}/settlement/main`);
  return doc ? toSettlement(doc.data) : null;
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
