import "server-only";
import { cacheLife } from "next/cache";
import { prepareCodePost, type CodePostContent } from "./codePost";
import { getDocument, listDocuments, queryPosts, type Doc } from "./firestore";
import { isTelugu } from "./text";
import { blockIdsIn, toBlock, type PublicBlock } from "./blocks";
import { toCategory } from "@/lib/studio/postFields";
import { outlineOf, type StoryOutline } from "./storyOutline";

/**
 * Fresh content. The old Studio writes straight to Firestore and can't tell this app that a post
 * changed, so pages check again by time:
 * - revalidate: once a page is a minute old, the next visit still gets it at once but triggers a
 *   fresh build in the background; the visit after that sees the edit, or "not available"
 *   if the post was unpublished.
 * - stale: a reader moving between pages in the same tab reuses a page for at most a minute.
 * - expire: a page nobody opened for an hour is built fresh before it is shown.
 * Each refresh costs a few Firestore reads, at most once a minute per page.
 */
export const POST_LIFE = { stale: 60, revalidate: 60, expire: 3600 };

/** Same rules as the old app and the Firestore rules. */
const HANDLE = /^[a-z0-9_]{3,30}$/;
const SLUG = /^[a-z0-9-]{1,80}$/;
/** A writer has about 10 posts today; this is plenty for "next lesson" and the /@handle list. */
const WRITER_POST_LIMIT = 100;

export type Writer = { uid: string; handle: string; name: string; photo: string | null };

export type PostCard = {
  id: string;
  slug: string;
  title: string;
  /** Title is mostly Telugu */
  telugu: boolean;
  excerpt: string;
  coverImageId: string | null;
  minutes: number;
  publishedAt: string | null;
  /** The post's one category ("farming"), or null when it has none */
  category: string | null;
};

export type PostPage = {
  writer: Writer;
  post: PostCard & {
    commentsClosed: boolean;
    /** For share previews: the cover image, or else the first picture in the post */
    shareImageId: string | null;
  };
  /** Sanitized post body, ready for a declarative shadow root, and the post's own script. */
  content: CodePostContent;
  /** The questions in the post, in order, for the answer cards. */
  blocks: PublicBlock[];
  /** The same writer's post published right after this one; null on their newest post. */
  next: PostCard | null;
  /** Up to MORE_LIMIT of the writer's other posts, newest first, without this post and `next`. */
  more: PostCard[];
};

/** How many other posts "More from <writer>" shows under a post. */
const MORE_LIMIT = 4;

const text = (value: unknown) => (typeof value === "string" ? value : "");

function toCard({ id, data }: Doc): PostCard {
  // Some code posts carry the site name in their own <title>
  const title = text(data.title).replace(/\s*[|—–-]\s*weatblog\s*$/i, "");
  return {
    id,
    slug: text(data.slug),
    title,
    telugu: isTelugu(title),
    excerpt: text(data.excerpt),
    coverImageId: /^[A-Za-z0-9]{20}$/.test(text(data.coverImageId)) ? text(data.coverImageId) : null,
    minutes: Math.max(1, Number(data.readingMinutes) || 1),
    publishedAt: text(data.publishedAt) || null,
    category: toCategory(text(data.category)),
  };
}

/** "/@veera" arrives as "@veera" (or "%40veera"); anything without the @ is not a writer page. */
export function parseHandle(segment: string): string | null {
  const handle = decodeURIComponent(segment).match(/^@(.+)$/)?.[1];
  return handle && HANDLE.test(handle) ? handle : null;
}

/** Public profile of an active writer. Null for unknown handles and for profiles the rules keep private. */
async function getWriter(handle: string): Promise<Writer | null> {
  const uid = text((await getDocument(`handles/${handle}`))?.data.uid);
  if (!uid) return null;
  const user = (await getDocument(`users/${uid}`))?.data;
  if (user?.status !== "active") return null;
  return { uid, handle, name: text(user.displayName) || `@${handle}`, photo: text(user.photoURL) || null };
}

/** Most posts have one or two; this keeps a copied-in list from costing many reads. */
const MAX_BLOCKS = 20;

/** The post's blocks, as a signed-out visitor may read them: only blocks of this published post. */
async function getPostBlocks(postId: string, html: string): Promise<PublicBlock[]> {
  const docs = await Promise.all(blockIdsIn(html).slice(0, MAX_BLOCKS).map((id) => getDocument(`blocks/${id}`)));
  return docs.flatMap((doc) => {
    const block = doc && doc.data.postId === postId ? toBlock(doc.id, doc.data) : null;
    if (!block) return [];
    const { id, type, question, options, multiple, open } = block;
    return [{ id, type, question, options, multiple, open }];
  });
}

const firstImageId = (html: string) => html.match(/data-image-id="([A-Za-z0-9]{20})"/)?.[1] ?? null;

/** Code posts only in v1: rich-text posts show "not available" until they are supported. */
const isCodePost = (doc: Doc) => doc.data.format === "html";

/** The writer's published code posts, newest first. */
async function getWriterPosts(writer: Writer): Promise<Doc[]> {
  const docs = await queryPosts(
    { ownerUid: writer.uid, status: "published" },
    { newestFirst: true, limit: WRITER_POST_LIMIT },
  );
  return docs.filter(isCodePost);
}

export async function getPostPage(handle: string, slug: string): Promise<PostPage | null> {
  "use cache";
  cacheLife(POST_LIFE);

  if (!HANDLE.test(handle) || !SLUG.test(slug)) return null;
  const writer = await getWriter(handle);
  if (!writer) return null;

  // One query gives both the post and its neighbour. It uses the index the old app already has
  // (ownerUid + status + publishedAt desc), so no new Firestore index is needed.
  const posts = await getWriterPosts(writer);
  const index = posts.findIndex((doc) => doc.data.slug === slug);
  if (index === -1) return null;
  const found = posts[index];
  const body = (await getDocument(`posts/${found.id}/body/main`))?.data;
  if (!body) return null;
  const blocks = await getPostBlocks(found.id, text(body.html));

  return {
    writer,
    post: {
      ...toCard(found),
      commentsClosed: found.data.commentsClosed === true,
      shareImageId: text(found.data.coverImageId) || firstImageId(text(body.html)),
    },
    content: prepareCodePost(
      text(body.html),
      text(body.css),
      text(body.source),
      new Map(blocks.map((block) => [block.id, block])),
      text(body.snapshot),
    ),
    blocks,
    // Newest first, so the post published after this one sits just before it.
    next: index > 0 ? toCard(posts[index - 1]) : null,
    more: posts
      .filter((_, i) => i !== index && i !== index - 1)
      .slice(0, MORE_LIMIT)
      .map(toCard),
  };
}

export type RecentPost = { writer: Pick<Writer, "handle" | "name" | "photo">; post: PostCard };

/**
 * The newest published code posts from all writers, for the home page and for prerendering.
 * Posts whose writer profile is not public (not an active writer) are left out, like their post pages.
 */
export async function getRecentPosts(limit = 50): Promise<RecentPost[]> {
  "use cache";
  cacheLife(POST_LIFE);

  const posts = (await queryPosts({ status: "published" }, { newestFirst: true, limit })).filter(isCodePost);
  const uids = [...new Set(posts.map((post) => text(post.data.ownerUid)))];
  const writers = new Map(
    await Promise.all(
      uids.map(async (uid) => {
        const user = (await getDocument(`users/${uid}`))?.data;
        const handle = user?.status === "active" ? text(user.handle) : "";
        const writer = handle
          ? { handle, name: text(user?.displayName) || `@${handle}`, photo: text(user?.photoURL) || null }
          : null;
        return [uid, writer] as const;
      }),
    ),
  );
  return posts.flatMap((doc) => {
    const writer = writers.get(text(doc.data.ownerUid));
    return writer ? [{ writer, post: toCard(doc) }] : [];
  });
}

/** Recent posts, prerendered at build time. Values are URL segments ("@veera"). */
export async function listPostParams(): Promise<{ handle: string; slug: string }[]> {
  return (await getRecentPosts()).map(({ writer, post }) => ({ handle: `@${writer.handle}`, slug: post.slug }));
}

export type WriterPage = { writer: Writer; posts: PostCard[] };

export async function getWriterPage(handle: string): Promise<WriterPage | null> {
  "use cache";
  cacheLife(POST_LIFE);

  if (!HANDLE.test(handle)) return null;
  const writer = await getWriter(handle);
  if (!writer) return null;
  return { writer, posts: (await getWriterPosts(writer)).map(toCard) };
}

/**
 * Like totals per post id (postStats), for the story cards: one read for all of them, kept for a
 * minute. Only posts with at least one like; {} when the read fails.
 */
export async function getLikeCounts(): Promise<Record<string, number>> {
  "use cache";
  cacheLife(POST_LIFE);
  try {
    const counts: Record<string, number> = {};
    for (const { id, data } of await listDocuments("postStats", 300)) {
      if (typeof data.likes === "number" && data.likes > 0) counts[id] = data.likes;
    }
    return counts;
  } catch (error) {
    console.error("Reading the like counts failed", error);
    return {};
  }
}

/**
 * What's inside a story, for its feature card on the home page (lib/storyOutline). Read from the
 * post's text; kept for 15 minutes, as headings change rarely. Null when there is nothing to show.
 */
export async function getStoryOutline(postId: string): Promise<StoryOutline | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });
  try {
    const body = (await getDocument(`posts/${postId}/body/main`))?.data;
    return outlineOf(text(body?.html));
  } catch (error) {
    console.error("Reading a story outline failed", error);
    return null;
  }
}
