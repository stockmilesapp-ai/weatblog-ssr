// A reader's answers to blocks. Loaded only when a reader answers, or has answered before in
// this browser, so a post page downloads no Firebase until then. The rules
// (firestore.rules, blocks/) check every field; the count moves in the same batch.
import { FirebaseError } from "firebase/app";
import { doc, getDoc, increment, serverTimestamp, setDoc, writeBatch } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { answeringUser, currentUid, errorMessage } from "@/lib/client/auth";
import type { AgeGroup } from "@/lib/blocks";

export { signIn } from "@/lib/client/auth";

export type MyAnswer = { choices: string[]; text: string | null };

const blockRef = (id: string) => doc(db, "blocks", id);
const responseRef = (id: string, uid: string) => doc(db, "blocks", id, "responses", uid);
const ageRef = (id: string, uid: string) => doc(db, "blocks", id, "demographics", uid);

/** Signed in now (Google or anonymous): null means nobody, so the reader picks how to answer */
export async function whoIsAnswering(): Promise<"google" | "anonymous" | null> {
  const uid = await currentUid();
  if (!uid) return null;
  const { auth } = await import("@/lib/client/firebase");
  return auth.currentUser?.isAnonymous ? "anonymous" : "google";
}

/** The reader's answer and whether the block is still open, read fresh */
export async function loadMyAnswer(blockId: string): Promise<{ answer: MyAnswer | null; open: boolean | null }> {
  const uid = await currentUid();
  const [block, mine] = await Promise.all([
    getDoc(blockRef(blockId)).catch(() => null),
    uid ? getDoc(responseRef(blockId, uid)).catch(() => null) : null,
  ]);
  const open = block?.exists() ? block.data().open === true : null;
  if (!mine?.exists()) return { answer: null, open };
  const data = mine.data();
  return {
    answer: {
      choices: Array.isArray(data.choices) ? data.choices.filter((c): c is string => typeof c === "string") : [],
      text: typeof data.text === "string" ? data.text : null,
    },
    open,
  };
}

export class AnswerError extends Error {}

/**
 * The answer, the count +1 and (when given) the age group, in one batch. Name and photo come from
 * the sign-in token, as the rules check them against it.
 */
export async function sendAnswer(blockId: string, answer: MyAnswer, ageGroup: AgeGroup | null) {
  let user;
  try {
    user = await answeringUser();
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : "";
    if (code === "auth/operation-not-allowed" || code === "auth/admin-restricted-operation") {
      throw new AnswerError("Answering without signing in isn't available yet. Please answer with Google.");
    }
    throw new AnswerError(errorMessage(error) ?? "Couldn't start answering. Please try again.");
  }
  const anonymous = user.isAnonymous;
  const claims = anonymous ? null : (await user.getIdTokenResult()).claims;
  const batch = writeBatch(db);
  batch.set(responseRef(blockId, user.uid), {
    anonymous,
    name: typeof claims?.name === "string" ? claims.name : null,
    photo: typeof claims?.picture === "string" ? claims.picture : null,
    choices: answer.choices,
    text: answer.text,
    hidden: false,
    createdAt: serverTimestamp(),
  });
  batch.update(blockRef(blockId), { answers: increment(1) });
  if (ageGroup) batch.set(ageRef(blockId, user.uid), { ageGroup, createdAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (error) {
    console.error("sendAnswer failed", error);
    // Refused: already answered (another tab or device), closed, or a blocked account. The card
    // reloads the reader's answer and the block to tell which.
    if (error instanceof FirebaseError && error.code === "permission-denied") throw new AnswerError("refused");
    throw new AnswerError("Couldn't send your answer. Check your connection and try again.");
  }
}

/** The age group for an answer that has none yet (the rules allow adding, never changing) */
export async function addAgeGroup(blockId: string, ageGroup: AgeGroup) {
  const uid = await currentUid();
  if (!uid) return;
  await setDoc(ageRef(blockId, uid), { ageGroup, createdAt: serverTimestamp() });
}

/** The answer and its age group go, and the count goes down by one */
export async function removeAnswer(blockId: string) {
  const uid = await currentUid();
  if (!uid) return;
  const batch = writeBatch(db);
  batch.delete(responseRef(blockId, uid));
  // Deleting an age group that was never given is allowed and does nothing
  batch.delete(ageRef(blockId, uid));
  batch.update(blockRef(blockId), { answers: increment(-1) });
  await batch.commit();
}
