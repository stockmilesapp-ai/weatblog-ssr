// The one place that writes visit counts. Server only: it holds the service account key, and the
// Firestore rules refuse every browser write to traffic/, so only this code can change the counts.
import { cacheLife } from "next/cache";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";
import { firebaseConfig, USE_EMULATOR } from "@/lib/firebaseConfig";
import { indiaDay } from "@/lib/traffic";

const APP_NAME = "traffic";

/**
 * Under `npm run dev:studio` the emulator (a demo- project that can't reach live data). Otherwise
 * the key in FIREBASE_TRAFFIC_KEY, a service account with only the Cloud Datastore User role.
 * No key (local `next dev`, preview deploys): null, and nothing is counted.
 */
function store(): Firestore | null {
  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) return getFirestore(existing);

  let app: App;
  if (USE_EMULATOR && process.env.FIRESTORE_EMULATOR_HOST) {
    app = initializeApp({ projectId: firebaseConfig.projectId }, APP_NAME);
  } else {
    const raw = process.env.FIREBASE_TRAFFIC_KEY;
    if (!raw) return null;
    let key: { project_id?: string; client_email?: string; private_key?: string };
    try {
      key = JSON.parse(raw);
    } catch {
      console.error("FIREBASE_TRAFFIC_KEY is not valid JSON; visits are not counted");
      return null;
    }
    // The key must be for the live project, never another one
    if (key.project_id !== firebaseConfig.projectId || !key.client_email || !key.private_key) {
      console.error("FIREBASE_TRAFFIC_KEY is not a service account key for this project; visits are not counted");
      return null;
    }
    app = initializeApp(
      { credential: cert({ projectId: key.project_id, clientEmail: key.client_email, privateKey: key.private_key }), projectId: key.project_id },
      APP_NAME,
    );
  }
  return getFirestore(app);
}

/** Counts to add: plain numbers, and maps of counts by key (country, source, post, …) */
export type Increments = Record<string, number | Record<string, number>>;

export const countingEnabled = () => store() !== null;

/**
 * Adds the same counts to today's document and to the all-time one, in one batch. Map keys are
 * already cleaned; set() with merge treats them as plain keys, never as field paths.
 */
export async function addCounts(counts: Increments, at = new Date()) {
  const db = store();
  if (!db) return false;
  const data: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
  for (const [field, value] of Object.entries(counts)) {
    if (typeof value === "number") data[field] = FieldValue.increment(value);
    else if (Object.keys(value).length)
      data[field] = Object.fromEntries(Object.entries(value).map(([k, n]) => [k, FieldValue.increment(n)]));
  }
  const batch = db.batch();
  batch.set(db.doc(`traffic/days/d/${indiaDay(at)}`), data, { merge: true });
  batch.set(db.doc("traffic/total"), data, { merge: true });
  await batch.commit();
  return true;
}

/**
 * Published post ids from most to least viewed (all time), for the home page's "Most viewed"
 * order. Only the order leaves the server, never the numbers: readers can't see the totals.
 * Without a key (local `next dev`) or on any error: [], and "Most viewed" falls back to newest.
 */
export async function postViewOrder(): Promise<string[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });
  try {
    const db = store();
    if (!db) return [];
    const views = (await db.doc("traffic/total").get()).get("postViews") as Record<string, unknown> | undefined;
    return Object.entries(views ?? {})
      .flatMap(([id, n]) => (typeof n === "number" && n > 0 ? [[id, n] as const] : []))
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);
  } catch (error) {
    console.error("Reading the view order failed", error);
    return [];
  }
}
