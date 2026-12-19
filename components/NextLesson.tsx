import Link from "next/link";
import type { PostCard } from "@/lib/posts";

/** The writer's next published post: the way a returning reader moves lesson to lesson. */
export function NextLesson({ handle, post }: { handle: string; post: PostCard }) {
  return (
    <Link
      href={`/@${handle}/${post.slug}`}
      className="group my-8 block border-y border-soil/30 py-5 no-underline"
    >
      <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Next lesson</span>
      <span
        lang={post.telugu ? "te" : undefined}
        className={`mt-1 block text-lg font-semibold text-leaf group-hover:underline group-hover:underline-offset-4 ${post.telugu ? "leading-normal" : "leading-snug"}`}
      >
        {post.title} <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
