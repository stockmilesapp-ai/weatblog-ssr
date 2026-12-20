// A reader's like on a post. Loaded only when a reader taps Like, or liked the post before in
// this browser, so a post page downloads no Firebase until then. The rules (firestore.rules,
// posts/{postId}/likes and postStats) allow one like per person and move the total by one in
// the same batch.
import { FirebaseError } from "firebase/app";
import { doc, getDoc, increment, serverTimestamp, writeBatch } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import { answeringUser, currentUid } from "@/lib/client/auth";

const statsRef = (postId: string) => doc(db, "postStats", postId);
const likeRef = (postId: string, uid: string) => doc(db, "posts", postId, "likes", uid);

export class LikeError extends Error {}

/** The total, read fresh, and whether whoever is signed in here has liked the post */
export async function loadLike(postId: string): Promise<{ liked: boolean; likes: number }> {
  const uid = await currentUid();
  const [stats, mine] = await Promise.all([
    getDoc(statsRef(postId)),
    uid ? getDoc(likeRef(postId, uid)).catch(() => null) : null,
  ]);
  const likes = stats.exists() ? Number(stats.data().likes) || 0 : 0;
  return { liked: mine?.exists() === true, likes };
}

/** Like or take a like back, then read the fresh total */
export async function setLiked(postId: string, liked: boolean): Promise<{ liked: boolean; likes: number }> {
  let uid: string;
  try {
    uid = (await answeringUser()).uid;
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : "";
    if (code === "auth/operation-not-allowed" || code === "auth/admin-restricted-operation") {
      throw new LikeError("Likes aren't switched on yet. Please try again later.");
    }
    throw new LikeError("Couldn't reach the site. Check your connection and try again.");
  }
  const batch = writeBatch(db);
  if (liked) batch.set(likeRef(postId, uid), { createdAt: serverTimestamp() });
  else batch.delete(likeRef(postId, uid));
  // set + merge: the first like makes the total document
  batch.set(statsRef(postId), { likes: increment(liked ? 1 : -1) }, { merge: true });
  try {
    await batch.commit();
  } catch (error) {
    console.error("setLiked failed", error);
    // Refused: already liked or taken back elsewhere (another tab), or the post is gone.
    // The fresh state below tells the button which.
    if (!(error instanceof FirebaseError && error.code === "permission-denied")) {
      throw new LikeError("Couldn't save your like. Check your connection and try again.");
    }
  }
  return loadLike(postId);
}

