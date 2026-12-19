// The studio's reads of a writer's own posts, ported from the old app (features/posts/posts.ts
// listMyPosts and toPost). Reads only: saving and deleting come with the editor.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type DocumentData,
} from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";

export type StudioPost = {
  id: string;
  title: string;
  slug: string | null;
  status: "draft" | "published";
  /** html: a Code post. rich: a Write post from the old app, which this studio can't edit yet. */
  format: "html" | "rich";
  coverImageId: string | null;
  wordCount: number;
  /** ISO time, or null for a post saved without one */
  updatedAt: string | null;
};

const iso = (value: unknown) =>
  value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function"
    ? (value.toDate() as Date).toISOString()
    : null;

function toStudioPost(id: string, data: DocumentData): StudioPost {
  return {
    id,
    title: typeof data.title === "string" ? data.title : "",
    slug: typeof data.slug === "string" && data.slug ? data.slug : null,
    status: data.status === "published" ? "published" : "draft",
    format: data.format === "html" ? "html" : "rich",
    coverImageId: typeof data.coverImageId === "string" && data.coverImageId ? data.coverImageId : null,
    wordCount: typeof data.wordCount === "number" ? data.wordCount : 0,
    updatedAt: iso(data.updatedAt),
  };
}

/**
 * The writer's posts, last edited first. The rules allow this query because it filters on the
 * writer's own uid; the live project already has the index it needs (ownerUid, updatedAt desc).
 */
export async function listMyPosts(uid: string): Promise<StudioPost[]> {
  const snap = await getDocs(
    query(collection(db, "posts"), where("ownerUid", "==", uid), orderBy("updatedAt", "desc"), limit(100)),
  );
  return snap.docs.map((d) => toStudioPost(d.id, d.data()));
}

export type EditablePost = { post: StudioPost; source: string };

/** Post ids are Firestore auto ids, as in the old app */
export const isPostId = (id: string) => /^[A-Za-z0-9]{20}$/.test(id);

/**
 * A post and its source for the editor, only when it's the writer's own. The rules would also let
 * anyone read a published post, so the owner is checked here too. Reads only.
 */
export async function loadPostForEdit(id: string, uid: string): Promise<EditablePost> {
  const snap = await getDoc(doc(db, "posts", id));
  if (!snap.exists() || snap.data().ownerUid !== uid) throw new Error("This post isn't yours, or it doesn't exist.");
  const body = await getDoc(doc(db, "posts", id, "body", "main"));
  const source = body.data()?.source;
  return { post: toStudioPost(snap.id, snap.data()), source: typeof source === "string" ? source : "" };
}
