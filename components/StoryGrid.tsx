import type { CSSProperties } from "react";
import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { colourOf, type CategoryColours } from "@/lib/categoryColors";
import type { RecentPost } from "@/lib/posts";
import type { StoryOutline } from "@/lib/storyOutline";
import { EyeIcon, HeartIcon } from "@/components/statIcons";
import { categoryLabel, formatDate, isTelugu, shortCount, spokenStats, type CardStats } from "@/lib/text";

/**
 * Stories as a grid of cards in four sizes, like a magazine page. The first story is the feature;
 * the rest follow a fixed pattern, so a card's size depends only on its place in the list and the
 * grid packs them without holes except in the last row. One column on phones, where every card
 * is the same width and only the text length differs.
 */
type Size = "feature" | "wide" | "tall" | "standard";
const PATTERN: Size[] = ["standard", "standard", "wide", "standard", "tall", "standard", "standard", "wide"];
export const sizeAt = (index: number): Size => (index === 0 ? "feature" : PATTERN[(index - 1) % PATTERN.length]);

const SPAN: Record<Size, string> = {
  feature: "sm:col-span-2 sm:row-span-2",
  wide: "sm:col-span-2",
  tall: "sm:row-span-2",
  standard: "",
};
// Excerpt lines per size: tall cards are for reading more of the opening
const CLAMP: Record<Size, string> = {
  feature: "line-clamp-4 sm:line-clamp-6 text-lg",
  wide: "line-clamp-3 sm:line-clamp-2",
  tall: "line-clamp-4 sm:line-clamp-9",
  standard: "line-clamp-3",
};

export function StoryGrid({
  stories,
  colours,
  heading = "h3",
  uniform = false,
  stats = {},
  outlines = {},
}: {
  stories: RecentPost[];
  colours: CategoryColours;
  /** Views and likes per post id, only the ones above zero (lib/text cardStats) */
  stats?: CardStats;
  /** What's inside some stories, shown on a feature card (lib/storyOutline) */
  outlines?: Record<string, StoryOutline>;
  /** The card titles' level: h4 when the grid sits under a category heading */
  heading?: "h3" | "h4";
  /**
   * Every card the same size, at most 2 columns, without the writer line: for one writer's
   * stories ("More from" under a post, and the writer page), where the writer is already named.
   */
  uniform?: boolean;
}) {
  return (
    <ul
      className={`mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 ${uniform ? "" : "grid-flow-dense auto-rows-[minmax(12.5rem,auto)] lg:grid-cols-3"}`}
    >
      {stories.map((story, i) => (
        <StoryTile
          key={story.post.id}
          story={story}
          size={uniform ? "standard" : sizeAt(i)}
          colour={colourOf(colours, story.post.category)}
          heading={heading}
          showWriter={!uniform}
          stats={stats[story.post.id]}
          outline={outlines[story.post.id]}
        />
      ))}
    </ul>
  );
}

function StoryTile({
  story: { writer, post },
  size,
  colour,
  heading: Heading,
  showWriter,
  stats,
  outline,
}: {
  story: RecentPost;
  size: Size;
  colour: string;
  heading: "h3" | "h4";
  showWriter: boolean;
  stats?: { views?: number; likes?: number };
  outline?: StoryOutline;
}) {
  const feature = size === "feature";
  const label = categoryLabel(post.category);
  const excerptTelugu = isTelugu(post.excerpt);

  return (
    <li
      // --cat: this category's colour, for the pill, the feature tint and the background word
      style={{ "--cat": colour } as CSSProperties}
      className={`group @container relative isolate flex flex-col overflow-hidden rounded-xl p-5 ring-1 ring-line transition-shadow duration-200 ease-out hover:shadow-[0_8px_24px_-12px_rgb(31_26_20/0.25)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-leaf sm:p-6 ${feature ? "bg-[color-mix(in_srgb,var(--cat)_7%,white)]" : "bg-white"} ${SPAN[size]}`}
    >
      {feature && (
        // The category written large as the feature's picture; decoration only
        <span
          aria-hidden="true"
          // Sized to the card (cqw), so even a long name fits; above the date line, never under it
          className="pointer-events-none absolute right-5 bottom-14 -z-10 hidden font-[family-name:var(--font-pacifico)] text-[13cqw] leading-none whitespace-nowrap text-(--cat) opacity-[0.13] select-none sm:block"
        >
          {label}
        </span>
      )}

      {showWriter && (
        <Link
          href={`/@${writer.handle}`}
          // Above the card's stretched link, so the writer stays its own link
          className="relative z-10 mb-3 flex w-fit items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:underline"
        >
          <Avatar name={writer.name} photo={writer.photo} size={feature ? "size-8" : "size-6"} />
          {writer.name}
        </Link>
      )}

      <Heading
        lang={post.telugu ? "te" : undefined}
        className={`font-semibold text-balance text-soil ${feature ? "text-2xl sm:text-3xl" : "text-lg"} ${post.telugu ? "leading-normal" : "leading-snug"}`}
      >
        <Link
          href={`/@${writer.handle}/${post.slug}`}
          // The whole card opens the story; the focus ring is drawn on the card (has-[a:focus-visible])
          className="underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:outline-none"
        >
          {post.title}
        </Link>
      </Heading>

      {post.excerpt && (
        <p
          lang={excerptTelugu ? "te" : undefined}
          className={`mt-2 text-ink/80 ${excerptTelugu ? "leading-loose" : "leading-relaxed"} ${CLAMP[size]}`}
        >
          {post.excerpt}
        </p>
      )}

      {feature && outline && <FeatureOutline outline={outline} />}

      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-(--cat) ring-1 ring-[color-mix(in_srgb,var(--cat)_35%,white)]">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-(--cat)" />
          <span className="sr-only">Category: </span>
          {label}
        </span>
        <span>
          {formatDate(post.publishedAt)} · {post.minutes} min read
        </span>
        {stats && (
          // Right-aligned; on a full line it wraps to the next one and stays on the right
          <span className={`ml-auto inline-flex items-center gap-3 font-semibold text-ink/80 tabular-nums ${feature ? "text-base" : ""}`}>
            <span className="sr-only">{spokenStats(stats)}</span>
            {stats.views && (
              <span aria-hidden="true" className="inline-flex items-center gap-1">
                <EyeIcon className={feature ? "size-5" : "size-4"} />
                {shortCount(stats.views)}
              </span>
            )}
            {stats.likes && (
              <span aria-hidden="true" className="inline-flex items-center gap-1">
                <HeartIcon className={feature ? "size-5" : "size-4"} />
                {shortCount(stats.likes)}
              </span>
            )}
          </span>
        )}
      </p>
    </li>
  );
}

/**
 * "In this story" on the feature card: its section headings, or the start of its text. From
 * 640px only, where the feature is two rows tall; on phones every card is sized by its text.
 */
function FeatureOutline({ outline }: { outline: StoryOutline }) {
  if ("headings" in outline) {
    return (
      <div className="mt-6 hidden sm:block">
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">In this story</p>
        <ul className="mt-2.5 space-y-2 text-ink/80">
          {outline.headings.map((heading) => (
            <li
              key={heading}
              lang={isTelugu(heading) ? "te" : undefined}
              className="flex items-baseline gap-2.5 leading-snug"
            >
              <span aria-hidden="true" className="size-1.5 shrink-0 translate-y-[-0.15em] rounded-full bg-(--cat)" />
              <span className="truncate">{heading}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const telugu = isTelugu(outline.opening);
  return (
    <p
      lang={telugu ? "te" : undefined}
      className={`mt-4 hidden text-ink/70 sm:line-clamp-6 ${telugu ? "leading-loose" : "leading-relaxed"}`}
    >
      {outline.opening}
    </p>
  );
}
