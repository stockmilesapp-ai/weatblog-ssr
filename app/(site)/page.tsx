import type { Metadata } from "next";
import { Suspense } from "react";
import { categoryOptions } from "@/components/home/categoryOptions";
import { StoryBrowser, StoryControls } from "@/components/home/StoryBrowser";
import { StoryGrid } from "@/components/StoryGrid";
import { categoryColours } from "@/lib/categoryColors";
import { getRecentPosts } from "@/lib/posts";
import { postViewOrder } from "@/lib/server/trafficStore";

// Title, description and share preview come from the root layout
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Navigations here may wait for the data: its cache is too short for an instant shell.
export const instant = false;

// The newest stories from all writers, as a grid of cards in mixed sizes (components/StoryGrid).
export default async function HomePage() {
  const [stories, viewOrder] = await Promise.all([getRecentPosts(50), postViewOrder()]);
  const colours = categoryColours(stories.map(({ post }) => post));
  // Only ids of posts on this page leave the server, in order
  const listed = new Set(stories.map(({ post }) => post.id));
  const order = viewOrder.filter((id) => listed.has(id));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16">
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
                <StoryGrid stories={stories} colours={colours} />
              </>
            }
          >
            <StoryBrowser stories={stories} colours={colours} viewOrder={order} />
          </Suspense>
        )}
      </section>
    </main>
  );
}
