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
 * All-time views per post id, for the counts on story cards and the home page's "Most viewed"
 * order. Read once and kept for 15 minutes, so the cards on every page cost no extra reads.
 * Without a key (local `next dev`) or on any error: {}, so no counts show and "Most viewed"
 * falls back to newest.
 */
export async function postViewCounts(): Promise<Record<string, number>> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });
  try {
    const db = store();
    if (!db) return {};
    const views = (await db.doc("traffic/total").get()).get("postViews") as Record<string, unknown> | undefined;
    return Object.fromEntries(
      Object.entries(views ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] > 0),
    );
  } catch (error) {
    console.error("Reading the view counts failed", error);
    return {};
  }
}
