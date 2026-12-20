"use client";

import { useEffect, useState } from "react";
import { HeartIcon } from "@/components/statIcons";

// Firebase downloads only when it's needed: the reader taps Like, or liked this post before here.
const likes = () => import("@/lib/client/likes");

// This browser remembers which posts it liked, so the heart shows filled on the next visit
const likedKey = (postId: string) => `weatblog-liked-${postId}`;
const rememberLiked = (postId: string, liked: boolean) => {
  try {
    if (liked) localStorage.setItem(likedKey(postId), "1");
    else localStorage.removeItem(likedKey(postId));
  } catch {}
};
const remembersLiked = (postId: string) => {
  try {
    return localStorage.getItem(likedKey(postId)) === "1";
  } catch {
    return false;
  }
};

/**
 * Like a post, or take the like back. The count starts from the server's (cached for a minute)
 * and is read fresh once Firebase has loaded. One like per person, Google or anonymous.
 */
export function LikeButton({ postId, initialLikes }: { postId: string; initialLikes: number }) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialLikes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Liked before in this browser: show the reader's own state and the fresh total
  useEffect(() => {
    if (!remembersLiked(postId)) return;
    let active = true;
    likes()
      .then((m) => m.loadLike(postId))
      .then(
        (state) => {
          if (!active) return;
          setLiked(state.liked);
          setCount(state.likes);
          if (!state.liked) rememberLiked(postId, false); // taken back elsewhere, or the session is gone
        },
        () => {},
      );
    return () => {
      active = false;
    };
  }, [postId]);

  const toggle = async () => {
    if (busy) return;
    const next = !liked;
    // Shown at once; put right from the server's answer
    setBusy(true);
    setError(null);
    setLiked(next);
    setCount((n) => Math.max(0, n + (next ? 1 : -1)));
    try {
      const state = await (await likes()).setLiked(postId, next);
      setLiked(state.liked);
      setCount(state.likes);
      rememberLiked(postId, state.liked);
    } catch (e) {
      setLiked(!next);
      setCount((n) => Math.max(0, n + (next ? -1 : 1)));
      setError(e instanceof Error && e.message ? e.message : "Couldn't save your like. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={liked}
        aria-describedby={`likes-${postId}`}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
          liked ? "border-leaf bg-leaf/10 text-leaf" : "border-line text-ink hover:border-leaf hover:text-leaf"
        }`}
      >
        <HeartIcon filled={liked} />
        Like
        {count > 0 && (
          <span aria-hidden="true" className="font-normal tabular-nums">
            {count}
          </span>
        )}
      </button>
      {/* The total for screen readers, announced when it changes */}
      <span id={`likes-${postId}`} className="sr-only" aria-live="polite">
        {count === 1 ? "1 like" : `${count} likes`}
      </span>
      {error && (
        <p role="alert" className="text-sm text-muted">
          {error}
        </p>
      )}
    </div>
  );
}
