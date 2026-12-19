"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SpinnerIcon } from "@/components/comments/icons";
import { newPostId } from "@/lib/client/studioPosts";

/**
 * /studio/posts/new → /studio/posts/{new id}/edit, as in the old app. Nothing is written yet:
 * the post appears in Firestore on its first save, and a refresh keeps the same id.
 */
export function NewPost() {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/studio/posts/${newPostId()}/edit`);
  }, [router]);
  return (
    <p className="flex items-center gap-2 text-muted" role="status">
      <SpinnerIcon /> Starting a new post…
    </p>
  );
}
