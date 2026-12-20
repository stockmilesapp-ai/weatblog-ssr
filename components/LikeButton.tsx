"use client";

import { HeartIcon } from "@/components/statIcons";
import { useLike } from "@/components/useLike";

/** Like a post, or take the like back: the full button at the end of the post */
export function LikeButton({ postId, initialLikes }: { postId: string; initialLikes: number }) {
  const { liked, count, error, toggle } = useLike(postId, initialLikes);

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
