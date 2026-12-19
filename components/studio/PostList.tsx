"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SpinnerIcon } from "@/components/comments/icons";
import { useAuth, type Viewer } from "@/lib/client/auth";
import { listMyPosts, type StudioPost } from "@/lib/client/studioPosts";
import { cleanupAbandonedDrafts } from "@/lib/client/studioWrites";
import { formatDate, isTelugu } from "@/lib/text";

type Loaded = { uid: string; posts: StudioPost[] } | { uid: string; failed: true };

// Once per account per visit: old drafts' unused images are cleaned up in the background
const cleanedUp = new Set<string>();

/** The studio home. StudioGate shows it only to a signed-in, approved writer. */
export function StudioPosts() {
  const { viewer } = useAuth();
  return viewer ? <PostList viewer={viewer} /> : null;
}

/**
 * The signed-in writer's posts, last edited first. The list only reads; the one write is the
 * quiet cleanup of drafts left for a week (never a post).
 */
function PostList({ viewer }: { viewer: Viewer }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    listMyPosts(viewer.uid).then(
      (posts) => active && setLoaded({ uid: viewer.uid, posts }),
      (error) => {
        console.error("listMyPosts failed", error);
        if (active) setLoaded({ uid: viewer.uid, failed: true });
      },
    );
    return () => {
      active = false;
    };
  }, [viewer.uid, attempt]);

  useEffect(() => {
    if (cleanedUp.has(viewer.uid)) return;
    cleanedUp.add(viewer.uid);
    cleanupAbandonedDrafts(viewer.uid).catch((error) => console.warn("Draft cleanup skipped", error));
  }, [viewer.uid]);

  // A result for an account that has since signed out doesn't count
  const current = loaded?.uid === viewer.uid ? loaded : null;

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-soil">Your posts</h1>
        <Link
          href="/studio/posts/new"
          className="inline-flex h-10 items-center rounded-full bg-leaf px-5 text-sm font-semibold text-cream no-underline hover:bg-leaf/90"
        >
          New post
        </Link>
      </div>

      {!viewer.handle && (
        <p className="mt-3 max-w-prose leading-relaxed text-ink/80">
          Your page link isn&apos;t set yet, so your published posts don&apos;t show on the home page. Choosing it
          comes to the studio soon.
        </p>
      )}

      {!current ? (
        <p className="mt-8 flex items-center gap-2 text-muted" role="status">
          <SpinnerIcon /> Loading your posts…
        </p>
      ) : "failed" in current ? (
        <div className="mt-8" role="alert">
          <p className="text-ink/80">Couldn&apos;t load your posts. Check your connection and try again.</p>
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
      ) : current.posts.length === 0 ? (
        <p className="mt-8 rounded-sm border border-dashed border-line px-5 py-10 text-center text-muted">
          No posts yet. Your first story starts here.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {current.posts.map((post) => (
            <PostRow key={post.id} post={post} handle={viewer.handle} />
          ))}
        </ul>
      )}
    </section>
  );
}

const linkClass = "inline-block py-2 text-sm font-semibold text-leaf underline-offset-4 hover:underline";

function PostRow({ post, handle }: { post: StudioPost; handle: string | null }) {
  const editable = post.format === "html";
  const editHref = `/studio/posts/${post.id}/edit`;
  // The reader site shows only Code posts, so a Write post has no page to view yet
  const viewHref =
    editable && post.status === "published" && post.slug && handle ? `/@${handle}/${post.slug}` : null;
  const telugu = isTelugu(post.title);

  return (
    // On a phone the links drop to their own line, so a long title keeps the full width
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-4">
      {/* A plain box when there's no cover, so the titles line up */}
      <div className="hidden size-16 shrink-0 overflow-hidden rounded-sm bg-paper sm:block" aria-hidden="true">
        {post.coverImageId && (
          // eslint-disable-next-line @next/next/no-img-element -- the small copy is already sized for this box
          <img src={`/img/${post.coverImageId}_sm`} alt="" loading="lazy" className="size-full object-cover" />
        )}
      </div>

      <div className="min-w-0 flex-1 basis-56">
        <p
          lang={telugu ? "te" : undefined}
          className={`line-clamp-2 font-semibold text-ink ${telugu ? "leading-normal" : "leading-snug"}`}
        >
          {post.title || <span className="font-normal text-muted italic">Untitled</span>}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span
            className={`rounded-sm border px-1.5 py-0.5 font-semibold ${
              post.status === "published" ? "border-soil/40 text-soil" : "border-line"
            }`}
          >
            {post.status === "published" ? "Published" : "Draft"}
          </span>
          <span>{editable ? "Code" : "Write"}</span>
          {post.updatedAt && <span>· Edited {formatDate(post.updatedAt)}</span>}
          {post.wordCount > 0 && <span>· {post.wordCount.toLocaleString("en-IN")} words</span>}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-x-4">
        {viewHref && (
          <Link href={viewHref} target="_blank" className={linkClass}>
            View<span className="sr-only">: {post.title || "Untitled"} (opens in a new tab)</span>
          </Link>
        )}
        {editable ? (
          <Link href={editHref} className={linkClass}>
            Edit<span className="sr-only">: {post.title || "Untitled"}</span>
          </Link>
        ) : (
          <span className="py-2 text-sm text-muted">Editing Write posts comes later</span>
        )}
      </div>
    </li>
  );
}
