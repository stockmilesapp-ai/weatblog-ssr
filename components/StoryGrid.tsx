import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { colourOf, type CategoryColours } from "@/lib/categoryColors";
import type { RecentPost } from "@/lib/posts";
import type { StoryOutline } from "@/lib/storyOutline";
import { EyeIcon, HeartIcon } from "@/components/statIcons";
import { categoryLabel, formatDate, isTelugu, shortCount, spokenStats, type CardStats } from "@/lib/text";

type Props = {
  stories: RecentPost[];
  colours: CategoryColours;
  stats?: CardStats;
  outlines?: Record<string, StoryOutline>;
  heading?: "h3" | "h4";
  uniform?: boolean;
};

/** The lead and the next two stories share a spread. Keep the DOM in reading order
 * when sorting, filtering or folding the side column under the lead on a phone. */
export function StoryGrid({ stories, colours, heading: Heading = "h3", uniform, stats, outlines }: Props) {
  const lead = !uniform && stories[0];
  const sameWriter = stories.every(({ writer }) => writer.handle === stories[0].writer.handle);

  function tile({ writer, post }: RecentPost, feature = false) {
    const url = `/@${writer.handle}/${post.slug}`;
    const counts = stats?.[post.id];
    const outline = feature && outlines?.[post.id];
    const showWriter = !uniform && (feature || !sameWriter);
    return (
      <article key={post.id} className="relative isolate min-w-0">
        {post.coverImageId && (
          // The small version is produced at upload, so discovery needs no image processing.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/img/${post.coverImageId}_sm`} alt="" loading="lazy"
            className={feature ? "mb-5 aspect-[5/2] w-full rounded-xl object-cover" : "float-right mb-2 ml-4 size-20 rounded-lg object-cover"} />
        )}
        <Heading
          lang={post.telugu ? "te" : undefined}
          className={`text-balance text-ink ${post.telugu
            ? `font-semibold leading-normal ${feature ? "text-[1.7rem] sm:text-4xl" : "text-xl sm:text-[1.375rem]"}`
            : `font-editorial font-normal tracking-[-0.025em] ${feature ? "text-[2rem] leading-[1.1] sm:text-[2.6rem] lg:text-[3.125rem]" : "text-[1.55rem] leading-[1.22] sm:text-[1.7rem]"}`}`}
        >
          <Link href={url} className="decoration-leaf/60 decoration-1 underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:underline">
            {post.title}
          </Link>
        </Heading>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-muted">
          <span className="font-semibold" style={{ color: colourOf(colours, post.category) }}>{categoryLabel(post.category)}</span>
          <span>{formatDate(post.publishedAt)} · {post.minutes} min read</span>
          {counts && (
            <span className="inline-flex items-center gap-2.5 tabular-nums">
              <span className="sr-only">{spokenStats(counts)}</span>
              {counts.views && <span aria-hidden="true" className="inline-flex items-center gap-1"><EyeIcon className="size-4" />{shortCount(counts.views)}</span>}
              {counts.likes && <span aria-hidden="true" className="inline-flex items-center gap-1"><HeartIcon className="size-4" />{shortCount(counts.likes)}</span>}
            </span>
          )}
        </div>
        {showWriter && (
          <Link href={`/@${writer.handle}`} className="relative z-1 mt-4 flex w-fit items-center gap-2 text-sm font-medium text-soil underline-offset-4 hover:underline">
            <Avatar name={writer.name} photo={writer.photo} size="size-6" />{writer.name}
          </Link>
        )}
        {post.excerpt && (feature || uniform) && (
          <p lang={isTelugu(post.excerpt) ? "te" : undefined}
            className={`mt-3 text-pretty text-muted [&:lang(te)]:leading-loose ${feature ? "text-lg leading-relaxed" : "line-clamp-3 leading-relaxed"}`}>
            {post.excerpt}
          </p>
        )}
        {feature && (
          <div className="mt-5 flex flex-wrap items-start gap-x-6 text-sm font-semibold text-leaf">
            <span className="pointer-events-none inline-flex h-10 items-center gap-2">
              Read the story
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12h17m-6-6 6 6-6 6" />
              </svg>
            </span>
            {outline && (
              <details className="relative z-1 min-w-0 flex-1 open:basis-full">
                <summary className="w-fit cursor-pointer py-2.5 text-muted hover:text-leaf">In this story</summary>
                <div className="text-sm leading-relaxed font-normal text-muted">
                  {"headings" in outline ? outline.headings.map((h) => <p key={h}>{h}</p>) : outline.opening}
                </div>
              </details>
            )}
          </div>
        )}
      </article>
    );
  }

  const rest = uniform ? stories : stories.slice(3);
  return (
    <div className="mt-5">
      {lead && (
        <div className={`grid gap-7 border-t border-line py-7 md:gap-10 md:py-11 ${stories.length > 1 ? "md:grid-cols-[1.6fr_1fr]" : "max-w-3xl"}`}>
          {tile(lead, true)}
          {stories.length > 1 && (
            <div className="min-w-0 border-t border-line pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-9">
              <p className="mb-4 text-sm font-semibold text-soil">More stories</p>
              <div className="divide-y divide-line border-t border-line">
                {stories.slice(1, 3).map((story) => <div key={story.post.id} className="flow-root py-5 last:pb-0">{tile(story)}</div>)}
              </div>
            </div>
          )}
        </div>
      )}
      {rest.length > 0 && (
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {rest.map((story) => <li key={story.post.id} className="min-w-0 border-t border-line py-6">{tile(story)}</li>)}
        </ul>
      )}
    </div>
  );
}
