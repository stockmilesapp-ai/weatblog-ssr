// The studio's reads of the visit totals (written only by /api/hit). The rules let only the site
// owner (a platform admin) read them. A range of days is one query plus the all-time document.
import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { addTotals, dayBefore, emptyTotals, indiaDay, toTotals, type TrafficTotals } from "@/lib/traffic";

export type TrafficDay = { day: string; totals: TrafficTotals };

export type TrafficRange = {
  /** Every day of the range, oldest first, empty days included */
  days: TrafficDay[];
  /** The whole range added up */
  sum: TrafficTotals;
  /** All time */
  total: TrafficTotals;
  /** The first day anything was counted, or null if nothing yet */
  firstDay: string | null;
};

/** The last `count` India days, today included */
export async function loadTraffic(count: number): Promise<TrafficRange> {
  const today = indiaDay();
  const start = dayBefore(today, count - 1);
  const days = collection(db, "traffic", "days", "d");
  const [snap, totalSnap, firstSnap] = await Promise.all([
    getDocs(query(days, where(documentId(), ">=", start), where(documentId(), "<=", today))),
    getDoc(doc(db, "traffic", "total")),
    // The oldest day only (one read), so the page can say since when it has been counting
    getDocs(query(days, orderBy(documentId()), limit(1))).then((s) => s.docs[0]?.id ?? null),
  ]);

  const byDay = new Map(snap.docs.map((d) => [d.id, toTotals(d.data())]));
  const list: TrafficDay[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const day = dayBefore(today, i);
    list.push({ day, totals: byDay.get(day) ?? emptyTotals() });
  }
  const sum = list.reduce((acc, d) => addTotals(acc, d.totals), emptyTotals());
  return { days: list, sum, total: toTotals(totalSnap.data()), firstDay: firstSnap };
}

/** Only the site owner sees traffic (the rules say the same) */
export const canSeeTraffic = (role: string | undefined) => role === "platform_admin";
