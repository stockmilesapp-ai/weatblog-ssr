import type { Metadata } from "next";
import { StoryItem } from "@/components/StoryItem";
import { getRecentPosts } from "@/lib/posts";

// Title, description and share preview come from the root layout
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Navigations here may wait for the data: its cache is too short for an instant shell.
export const instant = false;

// Minimal home page for v1: the newest stories from all writers. The designed home page comes later.
export default async function HomePage() {
  const stories = await getRecentPosts(20);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16">
      <header className="border-b border-soil/20 pb-8">
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-balance text-soil">From Code to Crops</h1>
        <p className="mt-3 max-w-prose text-lg leading-relaxed text-ink/80">
          A software engineer becoming a farmer in Andhra Pradesh, learning in public.
        </p>
      </header>

      <section aria-labelledby="all-stories" className="mt-10">
        <h2 id="all-stories" className="text-xl font-bold text-soil">
          All stories
        </h2>
        {stories.length === 0 ? (
          <p className="mt-3 text-muted">No published stories yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {stories.map(({ writer, post }) => (
              <StoryItem key={post.id} post={post} writer={writer} showWriter />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
