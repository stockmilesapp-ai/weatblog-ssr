// The studio's block writes. The rules (firestore.rules, blocks/) decide what's allowed:
// options are locked once anyone has answered, and only the owner deletes answers.
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { cleanDraft, toBlock, type Block, type BlockDraft } from "@/lib/blocks";

const blockRef = (id: string) => doc(db, "blocks", id);

export async function createBlock(uid: string, postId: string, draft: BlockDraft): Promise<Block> {
  const ref = doc(collection(db, "blocks"));
  const clean = cleanDraft(draft);
  await setDoc(ref, {
    ownerUid: uid,
    postId,
    ...clean,
    open: true,
    answers: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, ownerUid: uid, postId, ...clean, open: true, answers: 0 };
}

/** The question and options; the type stays. Refused by the rules once anyone has answered. */
export async function updateBlock(block: Block, draft: BlockDraft): Promise<Block> {
  const clean = cleanDraft({ ...draft, type: block.type });
  await updateDoc(blockRef(block.id), {
    question: clean.question,
    options: clean.options,
    multiple: clean.multiple,
    updatedAt: serverTimestamp(),
  });
  return { ...block, ...clean };
}

export async function setBlockOpen(block: Block, open: boolean): Promise<Block> {
  await updateDoc(blockRef(block.id), { open, updatedAt: serverTimestamp() });
  return { ...block, open };
}

/** A block by id: null when it's missing or the rules don't let this writer read it */
export async function loadBlock(id: string): Promise<Block | null> {
  try {
    const snap = await getDoc(blockRef(id));
    return snap.exists() ? toBlock(snap.id, snap.data()) : null;
  } catch {
    return null;
  }
}

/** Every block this writer made for the post, tags in the code or not */
export async function listPostBlocks(uid: string, postId: string): Promise<Block[]> {
  const snap = await getDocs(
    query(collection(db, "blocks"), where("ownerUid", "==", uid), where("postId", "==", postId)),
  );
  return snap.docs.map((d) => toBlock(d.id, d.data())).filter((b): b is Block => b !== null);
}

/**
 * The block, its answers and its age groups. Batches of up to 500 writes: the answers go first,
 * the block last, so a failure part way leaves a block that can be deleted again.
 */
export async function deleteBlock(block: Block) {
  const [responses, demographics] = await Promise.all([
    getDocs(collection(db, "blocks", block.id, "responses")),
    getDocs(collection(db, "blocks", block.id, "demographics")),
  ]);
  const refs = [...responses.docs, ...demographics.docs].map((d) => d.ref);
  for (let i = 0; i < refs.length; i += 500) {
    const batch = writeBatch(db);
    refs.slice(i, i + 500).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  await deleteDoc(blockRef(block.id));
}

/** When a post is deleted: all its blocks with their answers */
export async function deletePostBlocks(uid: string, postId: string) {
  for (const block of await listPostBlocks(uid, postId)) await deleteBlock(block);
}
