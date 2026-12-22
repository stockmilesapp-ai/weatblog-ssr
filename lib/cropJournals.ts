import "server-only";
import { cacheLife } from "next/cache";
import { getDocument, queryNewest, type Doc } from "./firestore";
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

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "2026-06-15" → "15 Jun 2026", read as a calendar day (no time zone shift) */
export function formatDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? DAY.format(new Date(`${day}T00:00:00Z`)) : "";
}

/** 6 → "6 acres", 2.5 → "2.5 acres", 1 → "1 acre" */
export const acresLabel = (acres: number) => `${acres.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${acres === 1 ? "acre" : "acres"}`;
