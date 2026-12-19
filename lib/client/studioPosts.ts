// The studio's reads of a writer's own posts, ported from the old app (features/posts/posts.ts
// listMyPosts and toPost). Reads only: saving and deleting come with the editor.
import { collection, getDocs, limit, orderBy, query, where, type DocumentData } from "firebase/firestore/lite";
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
