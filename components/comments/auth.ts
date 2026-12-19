// Google sign-in for commenting, ported from the old app (features/auth/auth.ts,
// features/account/account.ts ensureUser, app/store/useAuthStore.ts), reader side only.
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

let state: AuthState = { status: "loading", viewer: null, signingIn: false, error: null };
const listeners = new Set<() => void>();
const set = (changes: Partial<AuthState>) => {
  state = { ...state, ...changes };
  listeners.forEach((l) => l());
};

/**
 * users/{uid}: on first sign-in from a post, an active reader (the only shape the rules allow).
 * Later sign-ins update lastLoginAt, and the name/photo if they changed in Google.
 */
async function ensureUser(user: User): Promise<Viewer> {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const name = user.displayName ?? null;
  const photo = user.photoURL ?? null;

  if (!snap.exists()) {
    await setDoc(ref, {
      displayName: name,
      photoURL: photo,
      role: "reader",
      status: "active",
      handle: null,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    return { uid: user.uid, name, photo, role: "reader", status: "active", handle: null };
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
  if (started) return;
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
    () => state,
  );
}

const provider = new GoogleAuthProvider();
// More than one Google account on the phone: always let the reader choose
provider.setCustomParameters({ prompt: "select_account" });

/** Popup first, so the reader stays on the page. In-app browsers block popups: redirect instead. */
export async function signIn() {
  set({ signingIn: true, error: null });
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
