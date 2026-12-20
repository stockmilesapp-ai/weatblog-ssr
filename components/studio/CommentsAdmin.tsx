"use client";

import { lazy, Suspense } from "react";
import { SpinnerIcon } from "@/components/comments/icons";
import { useAuth } from "@/lib/client/auth";

// The list cleans comment HTML with DOMPurify, which needs the browser, so it loads only there
const CommentsList = lazy(() => import("./CommentsAdminList"));

/** All comments on the writer's posts. StudioGate shows it only to a signed-in, approved writer. */
export function StudioComments() {
  const { viewer } = useAuth();
  if (!viewer) return null;
  return (
    <Suspense
      fallback={
        <p className="flex items-center gap-2 text-muted" role="status">
          <SpinnerIcon /> Loading comments…
        </p>
      }
    >
      <CommentsList viewer={viewer} />
    </Suspense>
  );
}
