// Google sign-in for comments and the studio, ported from the old app (features/auth/auth.ts,
// features/account/account.ts ensureUser and requestWriterRole, app/store/useAuthStore.ts).
import { useSyncExternalStore } from "react";
import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  getRedirectResult,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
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
  await fillProfile(user);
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

/**
 * Linking an anonymous reader to Google doesn't copy the Google name and photo onto the account,
 * so comments and answers would have no name. Copy them, and refresh the token: the rules compare
 * an answer's name and photo with the token's.
 */
async function fillProfile(user: User) {
  const google = user.providerData.find((p) => p.providerId === "google.com");
  if (!google) return;
  const changes: { displayName?: string; photoURL?: string } = {};
  if (!user.displayName && google.displayName) changes.displayName = google.displayName;
  if (!user.photoURL && google.photoURL) changes.photoURL = google.photoURL;
  if (!Object.keys(changes).length) return;
  await updateProfile(user, changes);
  await user.getIdToken(true);
}

let started = false;

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  onAuthStateChanged(auth, (user) => {
    // Someone who only answered a question without signing in has no account here: for the
    // header, comments and the studio they are signed out.
    if (!user || user.isAnonymous) return set({ status: "signed-out", viewer: null });
    loadAccount(user);
  });
  // After a redirect sign-in (popup blocked), any error shows up here
  getRedirectResult(auth).catch((error) => void signInInstead(error).catch((e) => set({ error: errorMessage(e) })));
}

function loadAccount(user: User) {
  set({ status: "loading" });
  ensureUser(user).then(
    (viewer) => set({ status: "signed-in", viewer, error: null }),
    (error) => {
      console.error("ensureUser failed", error);
      set({ status: "signed-out", viewer: null, error: "Couldn't load your account. Please try again." });
    },
  );
}

/**
 * Linking an anonymous reader to a Google account that already exists fails: sign in to that
 * account instead. Their answers from before stay with the anonymous id. Other errors pass on.
 */
async function signInInstead(error: unknown) {
  if (!(error instanceof FirebaseError) || error.code !== "auth/credential-already-in-use") throw error;
  const credential = GoogleAuthProvider.credentialFromError(error);
  if (!credential) throw error;
  await signInWithCredential(auth, credential);
}

/**
 * Who answers a question: the signed-in reader, or else a new anonymous session (kept in this
 * browser by Firebase). Throws when anonymous sign-in is off or the network is down.
 */
export async function answeringUser(): Promise<User> {
  start();
  await auth.authStateReady();
  return auth.currentUser ?? (await signInAnonymously(auth)).user;
}

/** The uid of whoever is signed in now, anonymous or not; null when nobody is. */
export async function currentUid(): Promise<string | null> {
  start();
  await auth.authStateReady();
  return auth.currentUser?.uid ?? null;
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

/**
 * Popup first, so the reader stays on the page. In-app browsers block popups: redirect instead.
 * A reader who answered anonymously is linked to Google, so their answers stay theirs.
 */
export async function signIn(intent: SignInIntent = "reader") {
  start();
  set({ signingIn: true, error: null });
  sessionStorage.setItem(INTENT_KEY, intent);
  await auth.authStateReady();
  const anonymous = auth.currentUser?.isAnonymous ? auth.currentUser : null;
  try {
    if (anonymous) {
      try {
        const { user } = await linkWithPopup(anonymous, provider);
        // The same uid, so Firebase doesn't announce a new sign-in: load the account here, with a
        // token that now carries the Google name and photo.
        await user.getIdToken(true);
        loadAccount(user);
      } catch (error) {
        await signInInstead(error);
      }
    } else {
      await signInWithPopup(auth, provider);
    }
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      (error.code === "auth/popup-blocked" || error.code === "auth/operation-not-supported-in-this-environment")
    ) {
      await (anonymous ? linkWithRedirect(anonymous, provider) : signInWithRedirect(auth, provider));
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
export function errorMessage(error: unknown): string | null {
  switch (error instanceof FirebaseError ? error.code : "") {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return null;
    case "auth/network-request-failed":
      return "Couldn't reach Google. Check your internet connection and try again.";
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return "This way of signing in isn't enabled for this site yet.";
    case "auth/unauthorized-domain":
      return "Sign-in isn't allowed from this address.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    default:
      return "Sign-in failed. Please try again.";
  }
}
