// The studio's writes: save, publish, versions and delete. Ported from the old app
// (features/posts/posts.ts savePost, deletePost, listRevisions, pruneRevisions). The live
// firestore.rules decide what's allowed; every write here matches them field for field.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  setDoc,
  type WriteBatch,
} from "firebase/firestore/lite";
import { db } from "@/lib/client/firebase";
import type { StudioPost } from "@/lib/client/studioPosts";
import { deletePostBlocks } from "@/lib/client/studioBlocks";
import { smallImageId } from "@/lib/client/studioImages";
import { makeSlug, type CardFields } from "@/lib/studio/postFields";

const KEEP_REVISIONS = 5;
/** A draft nobody touched for this long loses the images its post doesn't use */
const ABANDONED_DAYS = 7;

const postRef = (id: string) => doc(db, "posts", id);
const bodyRef = (id: string) => doc(db, "posts", id, "body", "main");
const revisionsRef = (id: string) => collection(db, "posts", id, "revisions");
const draftRef = (id: string) => doc(db, "drafts", id);

/** Uploaded for this post (the draft) or used before (the saved post), and not in `used` now */
async function unusedImageIds(postId: string, previous: StudioPost | null, used: string[]) {
  const draft = await getDoc(draftRef(postId)).catch(() => null);
  const uploaded: string[] = draft?.data()?.imageIds ?? [];
  const keep = new Set(used);
  return [...new Set([...uploaded, ...(previous?.imageIds ?? [])])].filter((id) => !keep.has(id));
}

function deleteImages(batch: WriteBatch, ids: string[]) {
  for (const id of ids) {
    batch.delete(doc(db, "images", id));
    batch.delete(doc(db, "images", smallImageId(id)));
  }
}

export type SaveInput = {
  postId: string;
  uid: string;
  title: string;
  status: "draft" | "published";
  /** From buildCustomPost: the clean body and its compiled CSS */
  html: string;
  css: string;
  source: string;
  /** The text the post's script builds (captureSnapshot); "" when it has none */
  snapshot: string;
  fields: CardFields;
  tags: string[];
  category: string | null;
  commentsClosed: boolean;
  /** The post as it is in Firestore now; null on the first save */
  previous: StudioPost | null;
  /**
   * Save and Publish: keep a version of the source, delete images no longer in the code and the
   * draft doc. Autosave does neither, so undo can still bring an image back.
   */
  cleanup: boolean;
};

/**
 * One batch: the post card, its body and (for Save/Publish) a version. All of it saves, or none.
 * The link is made once, on the first publish, so old links keep working when the title changes;
 * the publish date is set once too, so unpublishing and publishing again keeps the original date.
 */
export async function savePost(input: SaveInput): Promise<StudioPost> {
  const { postId, uid, title, status, fields, previous, tags, category, commentsClosed } = input;
  const now = serverTimestamp();
  const slug = previous?.slug ?? (status === "published" ? makeSlug(title, postId) : null);
  const firstPublish = status === "published" && !previous?.publishedAt;

  const card = {
    title,
    slug,
    status,
    tags,
    category,
    commentsClosed,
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
      createdAt: now,
      publishedAt: firstPublish ? now : null,
    });
  }
  batch.set(bodyRef(postId), {
    html: input.html,
    css: input.css,
    source: input.source,
    ...(input.snapshot ? { snapshot: input.snapshot } : {}),
    updatedAt: now,
  });
  if (input.cleanup) {
    deleteImages(batch, await unusedImageIds(postId, previous, fields.imageIds));
    batch.delete(draftRef(postId));
    batch.set(doc(revisionsRef(postId)), { title, source: input.source, savedAt: now });
  }
  await batch.commit();

  if (status === "published" && category) void registerCategory(category);
  if (input.cleanup) pruneRevisions(postId).catch((e) => console.warn("Version cleanup skipped", e));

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
    tags,
    category,
    commentsClosed,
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

/**
 * The whole post: first its blocks (with readers' answers), then in one batch the card, body,
 * versions, comments, all its images and its draft.
 */
export async function deletePost(post: StudioPost, uid: string) {
  await deletePostBlocks(uid, post.id);
  const [revisions, images] = await Promise.all([
    getDocs(revisionsRef(post.id)).then((snap) => snap.docs),
    unusedImageIds(post.id, post, []),
  ]);
  const batch = writeBatch(db);
  revisions.forEach((r) => batch.delete(r.ref));
  deleteImages(batch, images);
  batch.delete(draftRef(post.id));
  batch.delete(doc(db, "posts", post.id, "comments", "main"));
  batch.delete(bodyRef(post.id));
  batch.delete(postRef(post.id));
  await batch.commit();
}

// ---------- old drafts ----------

/**
 * Drafts untouched for a week: delete the images their post doesn't use, then the draft. A page
 * left without ever saving (no post doc) loses all its images. Returns how many were removed.
 */
export async function cleanupAbandonedDrafts(uid: string): Promise<number> {
  const cutoff = Timestamp.fromMillis(Date.now() - ABANDONED_DAYS * 86_400_000);
  const snap = await getDocs(
    query(collection(db, "drafts"), where("ownerUid", "==", uid), where("updatedAt", "<", cutoff), limit(20)),
  );
  let removed = 0;
  for (const draft of snap.docs) {
    const post = await getDoc(postRef(draft.id));
    const used = new Set<string>(post.exists() ? (post.data().imageIds ?? []) : []);
    const unused = (draft.data().imageIds as string[]).filter((id) => !used.has(id));
    const batch = writeBatch(db);
    deleteImages(batch, unused);
    batch.delete(draft.ref);
    await batch.commit();
    removed += unused.length;
  }
  return removed;
}

// ---------- categories ----------
// categories/{name} { createdAt }: the list of categories without reading every post. The rules let
// an active writer only add one; renaming or removing is done by hand in the console.

const categoriesRef = collection(db, "categories");
let categoriesCache: Promise<string[]> | null = null;

export function listCategories(): Promise<string[]> {
  if (!categoriesCache) {
    categoriesCache = getDocs(categoriesRef).then((snap) => snap.docs.map((d) => d.id).sort());
    categoriesCache.catch(() => (categoriesCache = null));
  }
  return categoriesCache;
}

/** After a publish: add the category to the list if it's new */
async function registerCategory(name: string) {
  try {
    const known = await listCategories();
    if (known.includes(name)) return;
    await setDoc(doc(categoriesRef, name), { createdAt: serverTimestamp() });
    categoriesCache = Promise.resolve([...known, name].sort());
  } catch (error) {
    // Someone else added it at the same moment: the rules refuse the second write, which is fine
    console.warn("Category not registered", name, error);
  }
}
