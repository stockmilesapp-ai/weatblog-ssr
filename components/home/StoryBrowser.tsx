"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CategorySelect, optionKey, type CategoryOption } from "@/components/home/CategorySelect";
import { categoryOptions } from "@/components/home/categoryOptions";
import { StoryGrid } from "@/components/StoryGrid";
import type { CategoryColours } from "@/lib/categoryColors";
import type { RecentPost } from "@/lib/posts";
import { categoryLabel, type CardStats } from "@/lib/text";
import type { StoryOutline } from "@/lib/storyOutline";

/**
 * The home page's story list with a category filter and a sort order. Both live in the address
 * (/?category=farming,technology&sort=oldest), so a filtered view can be shared and Back works.
 * The page loads already rendered (StoryControls without handlers, in page.tsx's Suspense
 * fallback); this takes over once the browser has the address.
 */
export const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "category", label: "Category A–Z" },
  { value: "views", label: "Most viewed" },
] as const;
type Sort = (typeof SORTS)[number]["value"];
const isSort = (v: string | null): v is Sort => SORTS.some((s) => s.value === v);

type Props = {
  stories: RecentPost[];
  colours: CategoryColours;
  /** Post ids, most viewed first */
  viewOrder: string[];
  /** Each card's views and likes (lib/text cardStats) */
  stats: CardStats;
  /** What's inside the newest stories, for whichever becomes a feature card */
  outlines: Record<string, StoryOutline>;
};

const time = (iso: string | null) => (iso ? Date.parse(iso) : 0);

function sortStories(stories: RecentPost[], sort: Sort, viewOrder: string[]) {
  const newest = (a: RecentPost, b: RecentPost) => time(b.post.publishedAt) - time(a.post.publishedAt);
  const list = [...stories];
  if (sort === "oldest") return list.sort((a, b) => -newest(a, b));
  if (sort === "views") {
    // Unviewed posts keep the newest-first order after the viewed ones
    const rank = new Map(viewOrder.map((id, i) => [id, i]));
    const at = (s: RecentPost) => rank.get(s.post.id) ?? Infinity;
    return list.sort((a, b) => at(a) - at(b) || newest(a, b));
  }
  return list.sort(newest);
}

export function StoryBrowser({ stories, colours, viewOrder, stats, outlines }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const options = categoryOptions(stories, colours);

  const sortParam = params.get("sort");
  const sort: Sort = isSort(sortParam) ? sortParam : "newest";
  const valid = new Set(options.map((o) => optionKey(o.name)));
  const fromUrl = (params.get("category") ?? "").split(",").filter((k) => valid.has(k));

  // The selection is kept here as well as in the address, so quick clicks build on each other
  // before the address catches up; when the address changes (Back, a shared link), it wins.
  const [selected, setSelected] = useState(fromUrl);
  const urlKey = params.get("category") ?? "";
  const [seenKey, setSeenKey] = useState(urlKey);
  if (urlKey !== seenKey) {
    setSeenKey(urlKey);
    setSelected(fromUrl);
  }

  const go = (next: { category?: string[]; sort?: Sort }) => {
    const q = new URLSearchParams(params);
    const category = next.category ?? selected;
    if (next.category) setSelected(next.category);
    const order = next.sort ?? sort;
    if (category.length) q.set("category", category.join(","));
    else q.delete("category");
    if (order !== "newest") q.set("sort", order);
    else q.delete("sort");
    // Commas read better than %2C in a shared link, and are safe in a query value
    const query = q.toString().replaceAll("%2C", ",");
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const shown = sortStories(
    stories.filter(({ post }) => selected.length === 0 || selected.includes(optionKey(post.category))),
    sort,
    viewOrder,
  );

  return (
    <>
      <StoryControls
        options={options}
        selected={selected}
        sort={sort}
        shown={shown.length}
        total={stories.length}
        onCategories={(category) => go({ category })}
        onSort={(s) => go({ sort: s })}
      />
      {shown.length === 0 ? (
        <p className="mt-6 text-muted">
          No stories in these categories.{" "}
          <button type="button" onClick={() => go({ category: [] })} className="font-semibold text-leaf underline-offset-4 hover:underline">
            Show all stories
          </button>
        </p>
      ) : sort === "category" ? (
        // One group per category, A to Z with "Other" last, each with its own feature card
        [...options]
          .sort((a, b) => (a.name === null ? 1 : b.name === null ? -1 : a.name.localeCompare(b.name)))
          .filter((o) => shown.some(({ post }) => post.category === o.name))
          .map((o) => (
            <section key={optionKey(o.name)} aria-labelledby={`group-${optionKey(o.name)}`} className="mt-8 first:mt-6">
              <h3 id={`group-${optionKey(o.name)}`} className="flex items-center gap-2 text-lg font-bold text-soil">
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: o.colour }} />
                {categoryLabel(o.name)}
              </h3>
              <StoryGrid stories={shown.filter(({ post }) => post.category === o.name)} colours={colours} stats={stats} outlines={outlines} heading="h4" />
            </section>
          ))
      ) : (
        <StoryGrid stories={shown} colours={colours} stats={stats} outlines={outlines} />
      )}
    </>
  );
}

/**
 * The "All stories" heading with the count beside it, then the filter and sort controls: one row
 * on computers, and on phones the heading line above the two controls side by side. Without
 * handlers (the page's first, server-rendered view) they show the default state and wait for the
 * browser.
 */
export function StoryControls({
  options,
  selected = [],
  sort = "newest",
  shown,
  total,
  onCategories,
  onSort,
}: {
  options: CategoryOption[];
  selected?: string[];
  sort?: Sort;
  shown: number;
  total: number;
  onCategories?: (next: string[]) => void;
  onSort?: (next: Sort) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex w-full items-baseline justify-between gap-3 sm:w-auto sm:justify-start">
        <h2 id="all-stories" className="font-editorial text-[1.6rem] leading-tight text-ink">
          All stories
        </h2>
        <p className="text-sm text-muted" aria-live="polite">
          {shown === total ? `${total} ${total === 1 ? "story" : "stories"}` : `Showing ${shown} of ${total}`}
        </p>
      </div>
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
        <CategorySelect options={options} selected={selected} onChange={(next) => onCategories?.(next)} />
        <label className="relative flex h-10 min-w-0 items-center rounded-lg bg-surface text-sm font-semibold text-soil ring-1 ring-line transition-colors hover:ring-leaf has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-leaf">
          {/* "Sort:" is shown from tablet width; phones have room for the choice only */}
          <span className="pointer-events-none hidden pl-3.5 text-muted sm:inline">Sort:</span>
          <select
            aria-label="Sort stories"
            value={sort}
            onChange={(e) => onSort?.(e.target.value as Sort)}
            className="h-full w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pr-9 pl-3.5 font-semibold text-soil focus:outline-none sm:w-auto sm:pl-1.5"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="pointer-events-none absolute right-3 size-4 text-muted">
            <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
          </svg>
        </label>
      </div>
    </div>
  );
}
