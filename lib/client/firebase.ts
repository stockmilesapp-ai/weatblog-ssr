// Firebase in the browser, for comments only. Imported lazily: nothing here downloads until a
// reader opens the comments. Firestore "lite" (no offline cache, no live updates) is much smaller
// than the full SDK and does everything comments need.
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore/lite";
import { firebaseConfig } from "@/lib/firebaseConfig";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
