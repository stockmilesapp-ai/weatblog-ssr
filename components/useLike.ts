"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// One like state per post for the whole page, so the Like button at the end of the post and the
// one in the floating bar always agree. Firebase downloads only when it's needed: the reader
// taps Like, or liked this post before in this browser.
const likes = () => import("@/lib/client/likes");

type LikeState = { liked: boolean; count: number; busy: boolean; error: string | null };

// Filled only in the browser (by effects and taps), never while rendering on the server
const states = new Map<string, LikeState>();
const checked = new Set<string>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
function update(postId: string, base: LikeState, patch: Partial<LikeState>) {
  states.set(postId, { ...(states.get(postId) ?? base), ...patch });
  listeners.forEach((listener) => listener());
}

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
 * A post's like state and the way to change it. The count starts from the server's (cached for
 * a minute) and is read fresh once Firebase has loaded. One like per person, Google or anonymous.
 */
export function useLike(postId: string, initialLikes: number) {
  const [base] = useState<LikeState>(() => ({ liked: false, count: initialLikes, busy: false, error: null }));
  const state = useSyncExternalStore(
    subscribe,
    () => states.get(postId) ?? base,
    () => base,
  );

  // Liked before in this browser: show the reader's own state and the fresh total (once per page)
  useEffect(() => {
    if (checked.has(postId)) return;
    checked.add(postId);
    if (!remembersLiked(postId)) return;
    likes()
      .then((m) => m.loadLike(postId))
      .then(
        ({ liked, likes: count }) => {
          update(postId, base, { liked, count });
          if (!liked) rememberLiked(postId, false); // taken back elsewhere, or the session is gone
        },
        () => {},
      );
  }, [postId, base]);

  const toggle = async () => {
    const now = states.get(postId) ?? base;
    if (now.busy) return;
    const next = !now.liked;
    // Shown at once; put right from the server's answer
    update(postId, base, { busy: true, error: null, liked: next, count: Math.max(0, now.count + (next ? 1 : -1)) });
    try {
      const fresh = await (await likes()).setLiked(postId, next);
      update(postId, base, { busy: false, liked: fresh.liked, count: fresh.likes });
      rememberLiked(postId, fresh.liked);
    } catch (e) {
      update(postId, base, {
        busy: false,
        liked: now.liked,
        count: now.count,
        error: e instanceof Error && e.message ? e.message : "Couldn't save your like. Please try again.",
      });
    }
  };

  return { ...state, toggle };
}
