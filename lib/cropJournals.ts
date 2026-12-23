import "server-only";
import { cacheLife } from "next/cache";
import { getDocument, listDocuments, queryGroup, queryNewest, type Doc } from "./firestore";
import { byDate, byRound, hasEnded, phaseOf, todayInIndia, toEntry, toRound, type LedgerEntry, type Phase, type Round } from "./ledger";
import { byNewest, toNote, type JournalNote } from "./notes";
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
  /** Growing, Completed or Ended, as of when the page was built (it is rebuilt every minute) */
  phase: Phase;
  createdAt: string | null;
};

const str = (value: unknown) => (typeof value === "string" ? value : "");

function toJournal({ id, data }: Doc, today: string, ended: boolean): CropJournal | null {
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
    phase: phaseOf(str(data.harvestOn), today, ended),
    createdAt: str(data.createdAt) || null,
  };
}

/** The newest journals, for the We Farm At page. Cached like posts: a new one shows within a minute. */
export async function getJournals(limit = 100): Promise<CropJournal[]> {
  "use cache";
  cacheLife(POST_LIFE);
  const docs = await queryNewest("cropJournals", "createdAt", limit);
  // Which crops have ended: every journal's rounds in one request. If that read fails (say the
  // rules allowing it aren't published yet), the list still shows, with no crop marked Ended.
  const rounds = await queryGroup("settlements").catch((error) => {
    console.error("Reading every journal's rounds failed", error);
    return [];
  });
  const ended = new Set(rounds.filter((r) => r.data.final === true).map((r) => r.path?.split("/")[1]));
  const today = todayInIndia();
  return docs.flatMap((doc) => toJournal(doc, today, ended.has(doc.id)) ?? []);
}

/** One journal, or null when it doesn't exist */
export async function getJournal(id: string): Promise<CropJournal | null> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(id)) return null;
  const [doc, rounds] = await Promise.all([getDocument(`cropJournals/${id}`), getRounds(id)]);
  return doc ? toJournal(doc, todayInIndia(), hasEnded(rounds)) : null;
}

/** The journal's settled rounds, first to last */
export async function getRounds(journalId: string): Promise<Round[]> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(journalId)) return [];
  const docs = await listDocuments(`cropJournals/${journalId}/settlements`, 500);
  return docs.flatMap(({ id, data }) => toRound(id, data) ?? []).sort(byRound);
}

/** The journal's ledger, oldest first. Cached like the journal: readers see a new entry within a minute. */
export async function getEntries(journalId: string): Promise<LedgerEntry[]> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(journalId)) return [];
  const docs = await listDocuments(`cropJournals/${journalId}/entries`, 300);
  return docs.flatMap(({ id, data }) => toEntry(id, data) ?? []).sort(byDate);
}

/** The journal's field notes, newest first. If they can't be read, the page shows without them. */
export async function getNotes(journalId: string): Promise<JournalNote[]> {
  "use cache";
  cacheLife(POST_LIFE);
  if (!/^[A-Za-z0-9]{20}$/.test(journalId)) return [];
  const docs = await listDocuments(`cropJournals/${journalId}/notes`, 500).catch((error) => {
    console.error("Reading the journal's notes failed", error);
    return [];
  });
  return docs.flatMap(({ id, data }) => toNote(id, data) ?? []).sort(byNewest);
}

export { acresLabel, formatDay } from "./weFarmAt";
