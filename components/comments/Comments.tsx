"use client";

import { lazy, Suspense, useState, useSyncExternalStore } from "react";
import type { CommentTarget } from "./commentData";
import { MessageIcon, SpinnerIcon } from "./icons";

// Same as the old app: the comments document is read only when the reader taps "Comments".
// Until then nothing about Firebase downloads, so the post page stays light.
const CommentsPanel = lazy(() => import("./CommentsPanel"));

/** target: the post or journal; ownerUid: its writer or farmer, who may delete any comment */
export type CommentsProps = { target: CommentTarget; ownerUid: string; closed: boolean };

// A link to the post ending in #comments (the studio's "Reply on the post") opens them at once
const onHashChange = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};
const hashIsComments = () => window.location.hash === "#comments";

export function Comments(props: CommentsProps) {
  const [pressed, setPressed] = useState(false);
  const linked = useSyncExternalStore(onHashChange, hashIsComments, () => false);

  // One id around every state, so #comments lands in the same place before and after they open
  return (
    <div id="comments" className="scroll-mt-20">
      {pressed || linked ? <OpenComments {...props} /> : <ClosedComments onOpen={() => setPressed(true)} />}
    </div>
  );
}

function ClosedComments({ onOpen }: { onOpen: () => void }) {
  return (
    <section aria-label="Comments">
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-leaf hover:text-leaf"
      >
        <MessageIcon />
        Comments
      </button>
    </section>
  );
}

function OpenComments(props: CommentsProps) {
  return (
    <Suspense
      fallback={
        <section aria-label="Comments">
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
