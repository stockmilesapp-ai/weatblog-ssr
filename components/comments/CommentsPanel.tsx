"use client";

// Comments under a post or a crop journal, ported from the old app (features/comments/CommentsSection.tsx and
// pages/writer/WriterPostPage.tsx PostComments). Everyone can read; writing needs Google sign-in.
// The editor is its own chunk: it downloads only when a signed-in reader can write.
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { FirebaseError } from "firebase/app";
import { signIn, signOut, useAuth, type Viewer } from "@/lib/client/auth";
import { Avatar } from "./Avatar";
import { addComment, deleteComment, loadComments, MAX_COMMENTS, type PostComment } from "./commentData";
import type { CommentsProps } from "./Comments";
import { GoogleG, MessageIcon, SpinnerIcon, TrashIcon } from "./icons";
import { sanitizeComment } from "./sanitizeComment";

const CommentEditor = lazy(() => import("./CommentEditor"));

type Loaded = { status: "loading" } | { status: "ready"; comments: PostComment[] } | { status: "error" };

export default function CommentsPanel(props: CommentsProps) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  async function load() {
    setLoaded({ status: "loading" });
    try {
      setLoaded({ status: "ready", comments: await loadComments(props.target) });
    } catch (e) {
      console.error("loadComments failed", e);
      setLoaded({ status: "error" });
    }
  }

  const { collection, id } = props.target;
  useEffect(() => {
    let active = true;
    loadComments({ collection, id }).then(
      (comments) => active && setLoaded({ status: "ready", comments }),
      (e) => {
        console.error("loadComments failed", e);
        if (active) setLoaded({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [collection, id]);

  // Opened by a #comments link: the story's cards above may have grown the page since the jump,
  // so go to the comments again once they're here
  const ready = loaded.status === "ready";
  useEffect(() => {
    if (ready && window.location.hash === "#comments") document.getElementById("comments")?.scrollIntoView();
  }, [ready]);

  return (
    <section aria-labelledby="comments-title" className="flex flex-col gap-5">
      <h2 id="comments-title" className="flex items-center gap-2 text-xl font-bold text-soil">
        <MessageIcon className="size-5" />
        Comments
        {loaded.status === "ready" && <span className="text-base font-normal text-muted">({loaded.comments.length})</span>}
      </h2>

      {loaded.status === "loading" && (
        <p className="flex items-center gap-2 text-sm text-muted" role="status">
          <SpinnerIcon /> Loading comments…
        </p>
      )}
      {loaded.status === "error" && (
        <p className="text-sm text-muted">
          Couldn’t load comments.{" "}
          <button type="button" onClick={load} className="cursor-pointer text-leaf underline">
            Try again
          </button>
        </p>
      )}
      {loaded.status === "ready" && (
        <Ready
          {...props}
          comments={loaded.comments}
          setComments={(update) =>
            setLoaded((prev) => (prev.status === "ready" ? { status: "ready", comments: update(prev.comments) } : prev))
          }
        />
      )}
    </section>
  );
}

/** What the rules allow: a "Writer" badge only for active writers, moderation for the post's writer and the admin. */
function toAuthor(viewer: Viewer) {
  const writer = viewer.role === "writer" || viewer.role === "platform_admin";
  return {
    uid: viewer.uid,
    name: viewer.name,
    photo: viewer.photo,
    handle: writer && viewer.status === "active" ? viewer.handle : null,
  };
}

function Ready({
  target,
  ownerUid,
  closed,
  comments,
  setComments,
}: CommentsProps & {
  comments: PostComment[];
  setComments: (update: (comments: PostComment[]) => PostComment[]) => void;
}) {
  const { status, viewer, signingIn, error } = useAuth();
  const full = comments.length >= MAX_COMMENTS;
  const canModerate = !!viewer && (viewer.uid === ownerUid || viewer.role === "platform_admin");
  const noun = target.collection === "posts" ? "post" : "journal";

  async function submit(html: string) {
    if (!viewer) return;
    try {
      const comment = await addComment(target, toAuthor(viewer), html);
      setComments((list) => [comment, ...list]);
    } catch (e) {
      console.error("addComment failed", e);
      if (e instanceof FirebaseError && e.code === "permission-denied") {
        // Full or closed in the meantime? Show the fresh list and say why
        const fresh = await loadComments(target).catch(() => null);
        if (fresh) setComments(() => fresh);
        throw new Error(
          fresh && fresh.length >= MAX_COMMENTS
            ? `Comments are full for this ${noun}.`
            : "Your comment couldn’t be posted. Comments may be closed, or your account can’t comment.",
        );
      }
      throw new Error("Couldn’t post your comment. Check your connection and try again.");
    }
  }

  async function remove(comment: PostComment) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await deleteComment(target, comment.id);
      setComments((list) => list.filter((c) => c.id !== comment.id));
    } catch (e) {
      console.error("deleteComment failed", e);
      window.alert("Couldn’t delete the comment. Please try again.");
    }
  }

  return (
    <>
      {closed ? (
        <Notice>Comments are closed for this {noun}.</Notice>
      ) : full ? (
        <Notice>
          Comments are full for this {noun} ({MAX_COMMENTS}).
        </Notice>
      ) : status === "loading" ? null : !viewer ? (
        <div className="flex flex-col items-start gap-2 rounded-xl border border-line bg-surface/60 p-4">
          <p className="text-sm text-muted">Sign in with Google to join the conversation.</p>
          <button
            type="button"
            onClick={() => void signIn()}
            disabled={signingIn}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] hover:border-ink disabled:cursor-wait disabled:opacity-70"
          >
            {signingIn ? <SpinnerIcon /> : <GoogleG />}
            Continue with Google to comment
          </button>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <PrivacyNote />
        </div>
      ) : viewer.status === "blocked" ? (
        <Notice>Your account can’t comment right now.</Notice>
      ) : (
        <EditorBoundary>
          <Suspense
            fallback={
              <p className="flex items-center gap-2 text-sm text-muted" role="status">
                <SpinnerIcon /> Opening the editor…
              </p>
            }
          >
            <CommentEditor
              draftKey={`weatblog-comment-draft:${target.collection === "posts" ? "" : "journal:"}${target.id}`}
              onSubmit={submit}
              footer={
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                    <Avatar name={viewer.name ?? ""} photo={viewer.photo} size="size-6" />
                    Commenting as <strong className="truncate text-ink">{viewer.name ?? "you"}</strong>
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      className="cursor-pointer text-xs underline hover:text-ink"
                    >
                      Sign out
                    </button>
                  </span>
                  <PrivacyNote />
                </div>
              }
            />
          </Suspense>
        </EditorBoundary>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-muted">No comments yet. Be the first to share your thoughts.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              canDelete={!!viewer && (viewer.uid === comment.uid || canModerate)}
              onDelete={() => remove(comment)}
            />
          ))}
        </ul>
      )}
    </>
  );
}

function CommentItem({ comment, canDelete, onDelete }: { comment: PostComment; canDelete: boolean; onDelete: () => void }) {
  const name = comment.name ?? "Reader";
  return (
    <li className="flex gap-3">
      <Avatar name={name} photo={comment.photo} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          {comment.handle ? (
            <Link href={`/@${comment.handle}`} className="font-semibold text-ink hover:text-leaf">
              {name}
            </Link>
          ) : (
            <span className="font-semibold text-ink">{name}</span>
          )}
          {comment.handle && (
            <span className="rounded-full bg-leaf/10 px-2 py-0.5 text-xs font-semibold text-leaf">Writer</span>
          )}
          <time dateTime={comment.at?.toISOString()} title={comment.at?.toLocaleString()} className="text-xs text-muted">
            {timeAgo(comment.at)}
          </time>
          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete comment"
              title="Delete comment"
              className="ms-auto inline-flex size-9 cursor-pointer items-center justify-center rounded text-muted hover:bg-line/50 hover:text-danger"
            >
              <TrashIcon />
            </button>
          )}
        </div>
        <div
          className="comment-body mt-1 text-base leading-relaxed break-words"
          // Cleaned again: whatever is in Firestore, only safe HTML reaches readers
          dangerouslySetInnerHTML={{ __html: sanitizeComment(comment.html) }}
        />
      </div>
    </li>
  );
}

/** If the editor fails, the page must not: show a message here instead. */
class EditorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("comment editor failed", error);
  }
  render() {
    return this.state.failed ? (
      <Notice>The comment box couldn’t open. Please refresh the page and try again.</Notice>
    ) : (
      this.props.children
    );
  }
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-line bg-surface/60 px-4 py-3 text-sm text-muted">{children}</p>;
}

function PrivacyNote() {
  return (
    <p className="text-xs text-muted">
      Your Google name and photo appear with your comment. Your email is never shown or shared.{" "}
      <Link href="/privacy" className="font-semibold text-leaf underline-offset-4 hover:underline">
        Privacy
      </Link>
    </p>
  );
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function timeAgo(date: Date | null) {
  if (!date) return "";
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}
