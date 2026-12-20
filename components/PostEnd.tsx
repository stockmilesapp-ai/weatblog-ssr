import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { StoryGrid } from "@/components/StoryGrid";
import type { CategoryColours } from "@/lib/categoryColors";
import type { CardStats } from "@/lib/text";
import type { PostCard, Writer } from "@/lib/posts";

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
          className="inline-block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          All stories <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}

/**
 * A few of the writer's other posts, so a reader who finished has somewhere to go: cards like the
 * home page's, all one size, in the home page's category colours.
 */
export function MoreFromWriter({
  writer,
  posts,
  colours,
  stats,
}: {
  writer: Writer;
  posts: PostCard[];
  colours: CategoryColours;
  stats: CardStats;
}) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="more-from" className="mt-10">
      <h2 id="more-from" className="text-xl font-bold text-soil">
        More from {writer.name}
      </h2>
      <StoryGrid stories={posts.map((post) => ({ writer, post }))} colours={colours} stats={stats} uniform />
    </section>
  );
}
