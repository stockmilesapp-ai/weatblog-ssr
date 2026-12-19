// Google sign-in for comments and the studio, ported from the old app (features/auth/auth.ts,
// features/account/account.ts ensureUser and requestWriterRole, app/store/useAuthStore.ts).
import { useSyncExternalStore } from "react";
import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore/lite";
import { auth, db } from "@/lib/client/firebase";

export type Viewer = {
  uid: string;
  name: string | null;
  photo: string | null;
  role: "reader" | "writer" | "platform_admin";
  status: "pending" | "active" | "blocked";
  handle: string | null;
};

/** loading: right after a page load Firebase doesn't know yet who is signed in. */
export type AuthState = {
  status: "loading" | "signed-in" | "signed-out";
  viewer: Viewer | null;
  signingIn: boolean;
  error: string | null;
};

// The server never knows who is signed in: it always renders "loading", and so does the
// browser's first render, so the two match. Firebase then fills in the real state.
const LOADING: AuthState = { status: "loading", viewer: null, signingIn: false, error: null };
let state: AuthState = LOADING;
const listeners = new Set<() => void>();
const set = (changes: Partial<AuthState>) => {
  state = { ...state, ...changes };
  listeners.forEach((l) => l());
};

/** Where a sign-in started. It decides the account a first sign-in creates, as in the old app. */
export type SignInIntent = "reader" | "writer";
// Kept across a redirect sign-in, which reloads the page.
const INTENT_KEY = "weatblog-sign-in-intent";
const readIntent = (): SignInIntent =>
  typeof sessionStorage !== "undefined" && sessionStorage.getItem(INTENT_KEY) === "writer" ? "writer" : "reader";

/**
 * users/{uid}: on first sign-in, an active reader (from a post) or a pending writer (from the
 * studio), the only two shapes the rules allow. Later sign-ins update lastLoginAt, and the
 * name/photo if they changed in Google.
 */
async function ensureUser(user: User): Promise<Viewer> {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const name = user.displayName ?? null;
  const photo = user.photoURL ?? null;

  if (!snap.exists()) {
    const writer = readIntent() === "writer";
    const role = writer ? "writer" : "reader";
    const status = writer ? "pending" : "active";
    await setDoc(ref, {
      displayName: name,
      photoURL: photo,
      role,
      status,
      handle: null,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    return { uid: user.uid, name, photo, role, status, handle: null };
  }

  const data = snap.data();
  const changes: Record<string, unknown> = { lastLoginAt: serverTimestamp() };
  if (data.displayName !== name) changes.displayName = name;
  if (data.photoURL !== photo) changes.photoURL = photo;
  await updateDoc(ref, changes);
  return { uid: user.uid, name, photo, role: data.role, status: data.status, handle: data.handle ?? null };
}

let started = false;

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  onAuthStateChanged(auth, (user) => {
    if (!user) return set({ status: "signed-out", viewer: null });
    set({ status: "loading" });
    ensureUser(user).then(
      (viewer) => set({ status: "signed-in", viewer, error: null }),
      (error) => {
        console.error("ensureUser failed", error);
        set({ status: "signed-out", viewer: null, error: "Couldn't load your account. Please try again." });
      },
    );
  });
  // After a redirect sign-in (popup blocked), any error shows up here
  getRedirectResult(auth).catch((error) => set({ error: errorMessage(error) }));
}

export function useAuth(): AuthState {
  start();
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => LOADING,
  );
}

const provider = new GoogleAuthProvider();
// More than one Google account on the phone: always let the reader choose
provider.setCustomParameters({ prompt: "select_account" });

/** Popup first, so the reader stays on the page. In-app browsers block popups: redirect instead. */
export async function signIn(intent: SignInIntent = "reader") {
  set({ signingIn: true, error: null });
  sessionStorage.setItem(INTENT_KEY, intent);
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      (error.code === "auth/popup-blocked" || error.code === "auth/operation-not-supported-in-this-environment")
    ) {
      await signInWithRedirect(auth, provider);
      return;
    }
    set({ error: errorMessage(error) });
  } finally {
    set({ signingIn: false });
  }
}

export const signOut = () => firebaseSignOut(auth);

/** Writers and the site owner may use the studio, once an admin has approved them. */
export const canUseStudio = (viewer: Viewer | null) =>
  !!viewer && viewer.status === "active" && (viewer.role === "writer" || viewer.role === "platform_admin");

/** A reader asks to become a writer: reader/active becomes writer/pending (the rules allow only this). */
export async function requestWriterRole() {
  const viewer = state.viewer;
  if (!viewer) return;
  await updateDoc(doc(db, "users", viewer.uid), { role: "writer", status: "pending" });
  set({ viewer: { ...viewer, role: "writer", status: "pending" } });
}

/** Message for the reader; null when they closed the popup themselves. */
function errorMessage(error: unknown): string | null {
  switch (error instanceof FirebaseError ? error.code : "") {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return null;
    case "auth/network-request-failed":
      return "Couldn't reach Google. Check your internet connection and try again.";
    case "auth/operation-not-allowed":
      return "Google sign-in isn't enabled for this site yet.";
    case "auth/unauthorized-domain":
      return "Sign-in isn't allowed from this address.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    default:
      return "Sign-in failed. Please try again.";
  }
}
