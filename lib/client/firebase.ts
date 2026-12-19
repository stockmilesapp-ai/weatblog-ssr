// Firebase in the browser, for comments and the studio. Imported lazily: nothing here downloads until a
// reader opens the comments. Firestore "lite" (no offline cache, no live updates) is much smaller
// than the full SDK and does everything comments need.
import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore/lite";
import { firebaseConfig, USE_EMULATOR } from "@/lib/firebaseConfig";

const fresh = !getApps().length;
export const app = fresh ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);

// Same ports as firebase.json. Only once per page, before the first request.
// "localhost", not 127.0.0.1: the app runs on localhost, and the browser treats the two as
// different sites, which hides the sign-in result from Firebase after a redirect.
if (USE_EMULATOR && fresh) {
  connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "localhost", 8080);
}
