import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import type { PostCard, Writer } from "@/lib/posts";
import { categoryLabel, formatDate, isTelugu } from "@/lib/text";

type Props = {
  post: PostCard;
  writer: Pick<Writer, "handle" | "name" | "photo">;
  /** Show who wrote it: on lists with several writers. Off on a writer's own page. */
  showWriter?: boolean;
};

/** One story in a list (`<ul>`): title, a two-line excerpt, category, date and reading time. */
export function StoryItem({ post, writer, showWriter = false }: Props) {
  return (
    <li className="py-5">
      {showWriter && (
        <Link
          href={`/@${writer.handle}`}
          className="mb-2 flex w-fit items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:underline"
        >
          <Avatar name={writer.name} photo={writer.photo} size="size-6" />
          {writer.name}
        </Link>
      )}
      <Link
        href={`/@${writer.handle}/${post.slug}`}
        lang={post.telugu ? "te" : undefined}
        // py-0.5 makes a one-line title at least 24px tall to tap, without moving anything.
        // Telugu script needs more line height than English.
        className={`py-0.5 text-lg font-semibold text-leaf underline-offset-4 hover:underline ${post.telugu ? "leading-normal" : "leading-snug"}`}
      >
        {post.title}
      </Link>
      {post.excerpt && (
        <p lang={isTelugu(post.excerpt) ? "te" : undefined} className="mt-1 line-clamp-2 leading-relaxed text-ink/80">
          {post.excerpt}
        </p>
      )}
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-leaf ring-1 ring-leaf/30">
          <span className="sr-only">Category: </span>
          {categoryLabel(post.category)}
        </span>
        <span>
          {formatDate(post.publishedAt)} · {post.minutes} min read
        </span>
      </p>
    </li>
  );
}
