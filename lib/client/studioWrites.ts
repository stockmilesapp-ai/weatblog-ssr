// The studio's writes: save, publish, versions and delete. Ported from the old app
// (features/posts/posts.ts savePost, deletePost, listRevisions, pruneRevisions). The live
// firestore.rules decide what's allowed; every write here matches them field for field.
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import type { StudioPost } from "@/lib/client/studioPosts";
import { makeSlug, type CardFields } from "@/lib/studio/postFields";

const KEEP_REVISIONS = 5;

const postRef = (id: string) => doc(db, "posts", id);
const bodyRef = (id: string) => doc(db, "posts", id, "body", "main");
const revisionsRef = (id: string) => collection(db, "posts", id, "revisions");

export type SaveInput = {
  postId: string;
  uid: string;
  title: string;
  status: "draft" | "published";
  /** From buildCustomPost: the clean body and its compiled CSS */
  html: string;
  css: string;
  source: string;
  fields: CardFields;
  /** The post as it is in Firestore now; null on the first save */
  previous: StudioPost | null;
  /** Save and Publish keep a version of the source; autosave doesn't */
  keepVersion: boolean;
};

/**
 * One batch: the post card, its body and (for Save/Publish) a version. All of it saves, or none.
 * The link is made once, on the first publish, so old links keep working when the title changes;
 * the publish date is set once too, so unpublishing and publishing again keeps the original date.
 */
export async function savePost(input: SaveInput): Promise<StudioPost> {
  const { postId, uid, title, status, fields, previous } = input;
  const now = serverTimestamp();
  const slug = previous?.slug ?? (status === "published" ? makeSlug(title, postId) : null);
  const firstPublish = status === "published" && !previous?.publishedAt;

  const card = {
    title,
    slug,
    status,
    excerpt: fields.excerpt,
    coverImageId: fields.coverImageId,
    imageIds: fields.imageIds,
    wordCount: fields.wordCount,
    readingMinutes: fields.readingMinutes,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  if (previous) {
    // ownerUid, createdAt and format never change (the rules check that too)
    batch.update(postRef(postId), firstPublish ? { ...card, publishedAt: now } : card);
  } else {
    batch.set(postRef(postId), {
      ...card,
      ownerUid: uid,
      format: "html",
      tags: [],
      category: null,
      commentsClosed: false,
      createdAt: now,
      publishedAt: firstPublish ? now : null,
    });
  }
  batch.set(bodyRef(postId), { html: input.html, css: input.css, source: input.source, updatedAt: now });
  if (input.keepVersion) {
    batch.set(doc(revisionsRef(postId)), { title, source: input.source, savedAt: now });
  }
  await batch.commit();

  if (input.keepVersion) pruneRevisions(postId).catch((e) => console.warn("Version cleanup skipped", e));

  const saved = new Date().toISOString();
  return {
    id: postId,
    title,
    slug,
    status,
    format: "html",
    coverImageId: fields.coverImageId,
    wordCount: fields.wordCount,
    updatedAt: saved,
    tags: previous?.tags ?? [],
    category: previous?.category ?? null,
    commentsClosed: previous?.commentsClosed ?? false,
    imageIds: fields.imageIds,
    publishedAt: firstPublish ? saved : (previous?.publishedAt ?? null),
  };
}

// ---------- versions ----------

export type Revision = { id: string; title: string; source: string; savedAt: string | null };

export async function listRevisions(postId: string): Promise<Revision[]> {
  const snap = await getDocs(query(revisionsRef(postId), orderBy("savedAt", "desc"), limit(KEEP_REVISIONS)));
  return snap.docs.map((d) => {
    const data = d.data();
    const at = data.savedAt;
    return {
      id: d.id,
      title: typeof data.title === "string" ? data.title : "",
      source: typeof data.source === "string" ? data.source : "",
      savedAt: at && typeof at.toDate === "function" ? (at.toDate() as Date).toISOString() : null,
    };
  });
}

/** Keeps the last five */
async function pruneRevisions(postId: string) {
  const snap = await getDocs(query(revisionsRef(postId), orderBy("savedAt", "desc")));
  const old = snap.docs.slice(KEEP_REVISIONS);
  if (!old.length) return;
  const batch = writeBatch(db);
  old.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

// ---------- delete ----------

/** The whole post in one batch: card, body, versions, comments, its images and its draft */
export async function deletePost(post: StudioPost) {
  const revisions = (await getDocs(revisionsRef(post.id))).docs;
  const batch = writeBatch(db);
  revisions.forEach((r) => batch.delete(r.ref));
  for (const id of post.imageIds) {
    batch.delete(doc(db, "images", id));
    batch.delete(doc(db, "images", `${id}_sm`));
  }
  batch.delete(doc(db, "drafts", post.id));
  batch.delete(doc(db, "posts", post.id, "comments", "main"));
  batch.delete(bodyRef(post.id));
  batch.delete(postRef(post.id));
  await batch.commit();
}
