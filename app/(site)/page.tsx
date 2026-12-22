import type { Metadata } from "next";
import { Suspense } from "react";
import { categoryOptions } from "@/components/home/categoryOptions";
import { StoryBrowser, StoryControls } from "@/components/home/StoryBrowser";
import { StoryGrid } from "@/components/StoryGrid";
import { categoryColours } from "@/lib/categoryColors";
import { getLikeCounts, getRecentPosts, getStoryOutline } from "@/lib/posts";
import type { StoryOutline } from "@/lib/storyOutline";
import { postViewCounts } from "@/lib/server/trafficStore";
import { cardStats } from "@/lib/text";

// Title, description and share preview come from the root layout
export const metadata: Metadata = { alternates: { canonical: "/" } };

// How many of the newest stories get "In this story" on their feature card
const OUTLINED = 6;

// Navigations here may wait for the data: its cache is too short for an instant shell.
export const instant = false;

// The newest stories from all writers, as a grid of cards in mixed sizes (components/StoryGrid).
export default async function HomePage() {
  const [stories, counts, likes] = await Promise.all([getRecentPosts(50), postViewCounts(), getLikeCounts()]);
  const colours = categoryColours(stories.map(({ post }) => post));
  const ids = stories.map(({ post }) => post.id);
  // "Most viewed" order for the posts on this page, and each card's views and likes
  const order = ids.filter((id) => counts[id]).sort((a, b) => counts[b] - counts[a]);
  const stats = cardStats(counts, likes, ids);
  // What's inside the newest few stories, for the feature card (one read each, kept 15 minutes).
  // Other stories that become a feature after a filter or sort show their summary only.
  const outlines: Record<string, StoryOutline> = {};
  await Promise.all(
    ids.slice(0, OUTLINED).map(async (id) => {
      const outline = await getStoryOutline(id);
      if (outline) outlines[id] = outline;
    }),
  );

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-12 sm:px-5 sm:pt-7">
      {/* The stories start right under the header; the page's main heading is for screen readers
          and search engines only. The tagline is in the footer and the share preview. */}
      <h1 className="sr-only">WeAtBlog: From Code to Crops</h1>

      <section aria-labelledby="all-stories">
        {stories.length === 0 ? (
          <>
            <h2 id="all-stories" className="text-xl font-bold text-soil">
              All stories
            </h2>
            <p className="mt-3 text-muted">No published stories yet.</p>
          </>
        ) : (
          // The "All stories" heading is drawn by StoryControls, with the count beside it
          // First view, built on the server: all stories, newest first. The browser then applies
          // the filter and sort in the address (components/home/StoryBrowser).
          <Suspense
            fallback={
              <>
                <StoryControls options={categoryOptions(stories, colours)} shown={stories.length} total={stories.length} />
                <StoryGrid stories={stories} colours={colours} stats={stats} outlines={outlines} />
              </>
            }
          >
            <StoryBrowser stories={stories} colours={colours} viewOrder={order} stats={stats} outlines={outlines} />
          </Suspense>
        )}
      </section>
    </main>
  );
}
