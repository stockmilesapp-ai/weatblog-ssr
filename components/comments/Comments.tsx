"use client";

import { lazy, Suspense, useState } from "react";
import { MessageIcon, SpinnerIcon } from "./icons";

// Same as the old app: the comments document is read only when the reader taps "Comments".
// Until then nothing about Firebase downloads, so the post page stays light.
const CommentsPanel = lazy(() => import("./CommentsPanel"));

export type CommentsProps = { postId: string; postOwnerUid: string; closed: boolean };

export function Comments(props: CommentsProps) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <section aria-label="Comments" className="border-t border-line pt-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-leaf hover:text-leaf"
        >
          <MessageIcon />
          Comments
        </button>
      </section>
    );
  }

  return (
    <Suspense
      fallback={
        <section aria-label="Comments" className="border-t border-line pt-6">
          <p className="flex items-center gap-2 text-sm text-muted" role="status">
            <SpinnerIcon /> Loading comments…
          </p>
        </section>
      }
    >
      <CommentsPanel {...props} />
    </Suspense>
  );
}
