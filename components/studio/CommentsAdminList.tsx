"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Avatar } from "@/components/comments/Avatar";
import { deleteComment, postTarget } from "@/components/comments/commentData";
import { SpinnerIcon, TrashIcon } from "@/components/comments/icons";
import { sanitizeComment } from "@/components/comments/sanitizeComment";
import type { Viewer } from "@/lib/client/auth";
import {
  commentText,
  commentWhen,
  loadStudioOverview,
  postHref,
  type StudioComment,
  type StudioOverview,
} from "@/lib/client/studioComments";
import { isTelugu } from "@/lib/text";

type Loaded = { uid: string; data: StudioOverview } | { uid: string; failed: true };

const PAGE = 30;

/** Every comment on the writer's posts, newest first, filtered by post with ?post=<id>. */
export default function CommentsAdminList({ viewer }: { viewer: Viewer }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();
  const filter = useSearchParams().get("post");

  // Also runs again each time you come back to this page, so it never shows deleted comments
  useEffect(() => {
    let active = true;
    loadStudioOverview(viewer.uid).then(
      (data) => active && setLoaded({ uid: viewer.uid, data }),
      (error) => {
        console.error("loadStudioOverview failed", error);
        if (active) setLoaded({ uid: viewer.uid, failed: true });
      },
    );
    return () => {
      active = false;
    };
  }, [viewer.uid, attempt]);

  const current = loaded?.uid === viewer.uid ? loaded : null;

  const header = <h1 className="text-2xl font-bold text-soil">Comments</h1>;

  if (!current) {
    return (
      <section>
        {header}
        <p className="mt-8 flex items-center gap-2 text-muted" role="status">
          <SpinnerIcon /> Loading comments…
        </p>
      </section>
    );
  }
  if ("failed" in current) {
    return (
      <section>
        {header}
        <div className="mt-8" role="alert">
          <p className="text-ink/80">Couldn&apos;t load the comments. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => {
              setLoaded(null);
              setAttempt((n) => n + 1);
            }}
            className="mt-2 inline-block cursor-pointer py-2 font-semibold text-leaf underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  const { posts, comments } = current.data;
  const postsById = new Map(posts.map((p) => [p.id, p]));
  const counts = new Map<string, number>();
  for (const c of comments) counts.set(c.postId, (counts.get(c.postId) ?? 0) + 1);
  // A filter for a post that isn't yours, or has no comments left, shows all
  const active = filter && counts.has(filter) ? filter : null;
  const list = active ? comments.filter((c) => c.postId === active) : comments;

  function choose(postId: string) {
    setShown(PAGE);
    router.replace(postId ? `/studio/comments?post=${postId}` : "/studio/comments", { scroll: false });
  }

  async function remove(comment: StudioComment) {
    const who = comment.name || "a reader";
    if (!confirm(`Delete this comment by ${who}? This can't be undone.`)) return;
    const key = `${comment.postId}-${comment.id}`;
    setDeleting(key);
    setProblem(null);
    try {
      await deleteComment(postTarget(comment.postId), comment.id);
      setLoaded((prev) =>
        prev && "data" in prev
          ? {
              ...prev,
              data: {
                ...prev.data,
                comments: prev.data.comments.filter((c) => !(c.postId === comment.postId && c.id === comment.id)),
              },
            }
          : prev,
      );
    } catch (error) {
      console.error("deleteComment failed", error);
      setProblem("Couldn't delete the comment. Please try again.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section>
      {header}
      <p className="mt-2 text-sm text-muted">
        {comments.length === 0
          ? "No comments on your posts yet."
          : `${comments.length.toLocaleString("en-IN")} on ${counts.size} ${counts.size === 1 ? "post" : "posts"}. Readers can't edit comments, and you can delete any comment on your posts.`}
      </p>

      {comments.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label htmlFor="comment-post" className="text-sm font-semibold text-ink">
            Post
          </label>
          <select
            id="comment-post"
            value={active ?? ""}
            onChange={(e) => choose(e.target.value)}
            className="h-10 max-w-full min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-sm text-ink sm:max-w-md"
          >
            <option value="">All posts ({comments.length})</option>
            {posts
              .filter((p) => counts.has(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {(p.title || "Untitled").slice(0, 80)} ({counts.get(p.id)})
                </option>
              ))}
          </select>
        </div>
      )}

      {problem && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {problem}
        </p>
      )}

      {list.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {list.slice(0, shown).map((c) => {
            const post = postsById.get(c.postId);
            const view = post ? postHref(post, viewer.handle) : null;
            const key = `${c.postId}-${c.id}`;
            return (
              <AdminComment
                key={key}
                comment={c}
                postTitle={post?.title || "Untitled"}
                showPost={!active}
                onFilter={() => choose(c.postId)}
                replyHref={view ? `${view}#comments` : null}
                deleting={deleting === key}
                onDelete={() => void remove(c)}
              />
            );
          })}
        </ul>
      )}

      {list.length > shown && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-leaf hover:text-leaf"
        >
          Show more ({list.length - shown} left)
        </button>
      )}
    </section>
  );
}

function AdminComment(props: {
  comment: StudioComment;
  postTitle: string;
  showPost: boolean;
  onFilter: () => void;
  replyHref: string | null;
  deleting: boolean;
  onDelete: () => void;
}) {
  const { comment, postTitle } = props;
  const name = comment.name || "Reader";
  const telugu = isTelugu(commentText(comment.html));
  return (
    <li className="flex gap-3 py-4">
      <Avatar name={name} photo={comment.photo} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
          <span className="font-semibold text-ink">{name}</span>
          {comment.handle && (
            <span className="rounded-full bg-leaf/10 px-2 py-0.5 text-xs font-semibold text-leaf">Writer</span>
          )}
          <time dateTime={comment.at?.toISOString()} className="text-xs text-muted">
            {commentWhen(comment.at)}
          </time>
        </p>
        {props.showPost && (
          <p className="mt-0.5 text-xs text-muted">
            on{" "}
            <button
              type="button"
              onClick={props.onFilter}
              lang={isTelugu(postTitle) ? "te" : undefined}
              className="cursor-pointer text-start text-leaf underline-offset-4 hover:underline"
            >
              {postTitle}
            </button>
          </p>
        )}
        <div
          lang={telugu ? "te" : undefined}
          className="comment-body mt-1.5 text-base leading-relaxed break-words"
          // Cleaned again before showing, as on the post page
          dangerouslySetInnerHTML={{ __html: sanitizeComment(comment.html) }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-x-5">
          {props.replyHref && (
            <Link
              href={props.replyHref}
              target="_blank"
              className="inline-block py-1.5 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
            >
              Reply on the post<span className="sr-only"> (opens in a new tab)</span>
            </Link>
          )}
          <button
            type="button"
            onClick={props.onDelete}
            disabled={props.deleting}
            className="inline-flex cursor-pointer items-center gap-1.5 py-1.5 text-sm font-semibold text-muted hover:text-danger disabled:cursor-wait disabled:opacity-60"
          >
            {props.deleting ? <SpinnerIcon /> : <TrashIcon />}
            Delete<span className="sr-only"> comment by {name}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
