// Comment data, ported from the old app (features/comments/comments.ts). Posts and We Farm At crop
// journals share it. All comments of a post (or journal) live in one document:
// posts/{postId}/comments/main or cropJournals/{journalId}/comments/main
//   { items: { <id>: { uid, name, photo, handle, html, at } }, lastId, updatedAt }
// lastId names the one comment a write adds or removes, so the rules can check it. At most 50.
import { Timestamp, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";

export const MAX_COMMENTS = 50;
/** Text characters (formatting not counted) */
export const MAX_COMMENT_CHARS = 1000;
/** HTML with formatting (the rules check the same limit) */
export const MAX_COMMENT_HTML = 3000;

export type PostComment = {
  id: string;
  uid: string;
  name: string | null;
  photo: string | null;
  /** Set for writers: "Writer" badge and a /@handle link */
  handle: string | null;
  html: string;
  at: Date | null;
};

export type CommentAuthor = { uid: string; name: string | null; photo: string | null; handle: string | null };

/** What is commented on: a post, or a crop journal */
export type CommentTarget = { collection: "posts" | "cropJournals"; id: string };
export const postTarget = (id: string): CommentTarget => ({ collection: "posts", id });

const commentsRef = (target: CommentTarget) => doc(db, target.collection, target.id, "comments", "main");

/** Newest first. One read. */
export async function loadComments(target: CommentTarget): Promise<PostComment[]> {
  const snap = await getDoc(commentsRef(target));
  const items = (snap.data()?.items ?? {}) as Record<string, Record<string, unknown>>;
  return Object.entries(items)
    .map(([id, c]) => ({
      id,
      uid: String(c.uid ?? ""),
      name: typeof c.name === "string" ? c.name : null,
      photo: typeof c.photo === "string" ? c.photo : null,
      handle: typeof c.handle === "string" ? c.handle : null,
      html: typeof c.html === "string" ? c.html : "",
      at: c.at instanceof Timestamp ? c.at.toDate() : null,
    }))
    .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
}

const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function newCommentId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => ID_CHARS[b % ID_CHARS.length]).join("");
}

/** The first comment creates the document, later ones merge into it. Name and photo come from Google. */
export async function addComment(target: CommentTarget, author: CommentAuthor, html: string): Promise<PostComment> {
  const id = newCommentId();
  await setDoc(
    commentsRef(target),
    {
      items: { [id]: { ...author, html, at: serverTimestamp() } },
      lastId: id,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return { id, ...author, html, at: new Date() };
}

/** Your own, or any comment if you are the post's writer (the journal's farmer) or the admin. */
export async function deleteComment(target: CommentTarget, id: string) {
  await updateDoc(commentsRef(target), {
    [`items.${id}`]: deleteField(),
    lastId: id,
    updatedAt: serverTimestamp(),
  });
}
