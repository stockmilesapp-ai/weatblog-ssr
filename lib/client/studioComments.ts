// What the studio's Dashboard and Comments pages read: the writer's posts, every comment on them,
// and how many answers their blocks have. Only reads; deleting a comment is commentData's
// deleteComment, which the rules allow the post's writer for any comment on their post.
import { collection, getDocs, query, where } from "firebase/firestore/lite";
import { loadComments, postTarget, type PostComment } from "@/components/comments/commentData";
import { db } from "@/lib/client/firebase";
import { listMyPosts, type StudioPost } from "@/lib/client/studioPosts";

export type StudioComment = PostComment & { postId: string };

export type StudioOverview = {
  posts: StudioPost[];
  /** Newest first, across all posts */
  comments: StudioComment[];
  /** Answers to the blocks of each post, by post id */
  answers: Map<string, number>;
};

/**
 * One query for the posts, one read per post for its comments (all of a post's comments are in one
 * document), and one query for the blocks. Fine for a writer's up to 100 posts.
 */
export async function loadStudioOverview(uid: string): Promise<StudioOverview> {
  const [posts, answers] = await Promise.all([listMyPosts(uid), countAnswers(uid)]);
  const perPost = await Promise.all(
    posts.map(async (post) => (await loadComments(postTarget(post.id))).map((c) => ({ ...c, postId: post.id }))),
  );
  const comments = perPost.flat().sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  return { posts, comments, answers };
}

async function countAnswers(uid: string) {
  const snap = await getDocs(query(collection(db, "blocks"), where("ownerUid", "==", uid)));
  const answers = new Map<string, number>();
  for (const d of snap.docs) {
    const { postId, answers: n } = d.data();
    if (typeof postId === "string" && typeof n === "number") answers.set(postId, (answers.get(postId) ?? 0) + n);
  }
  return answers;
}

/** A comment's text without its formatting, for short previews. Browser only. */
export function commentText(html: string) {
  return (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** "19 Dec 2026, 4:05 pm", India time like the rest of the site */
const WHEN = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export const commentWhen = (at: Date | null) => (at ? WHEN.format(at) : "");

/** The reader page of a post, when it has one: published Code posts of a writer with a page link */
export function postHref(post: StudioPost, handle: string | null) {
  return post.format === "html" && post.status === "published" && post.slug && handle
    ? `/@${handle}/${post.slug}`
    : null;
}
