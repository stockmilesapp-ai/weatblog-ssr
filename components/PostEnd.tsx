import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import type { PostCard, Writer } from "@/lib/posts";
import { formatDate, isTelugu } from "@/lib/text";

/** Who wrote the post, with the way to their other stories. Sits right after the post. */
export function WriterCard({ writer }: { writer: Writer }) {
  return (
    <section aria-label="About the writer" className="flex items-center gap-4 border-t border-line pt-5">
      <Avatar name={writer.name} photo={writer.photo} size="size-12" />
      <div className="min-w-0">
        <p className="text-sm text-muted">Written by</p>
        <p className="text-lg font-bold leading-snug text-soil">{writer.name}</p>
        <Link
          href={`/@${writer.handle}`}
          className="mt-1 inline-block text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          All stories <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}

/** A few of the writer's other posts, so a reader who finished has somewhere to go. */
export function MoreFromWriter({ writer, posts }: { writer: Writer; posts: PostCard[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="more-from" className="mt-10">
      <h2 id="more-from" className="text-xl font-bold text-soil">
        More from {writer.name}
      </h2>
      <ul className="mt-2 divide-y divide-line">
        {posts.map((post) => (
          <li key={post.id} className="py-4">
            <Link
              href={`/@${writer.handle}/${post.slug}`}
              lang={post.telugu ? "te" : undefined}
              className="text-lg font-semibold leading-snug text-leaf underline-offset-4 hover:underline"
            >
              {post.title}
            </Link>
            {post.excerpt && (
              <p
                lang={isTelugu(post.excerpt) ? "te" : undefined}
                className="mt-1 line-clamp-2 leading-relaxed text-ink/80"
              >
                {post.excerpt}
              </p>
            )}
            <p className="mt-1 text-sm text-muted">
              {formatDate(post.publishedAt)} · {post.minutes} min read
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
