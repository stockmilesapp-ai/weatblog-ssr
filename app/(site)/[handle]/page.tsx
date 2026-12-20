import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/comments/Avatar";
import { StoryGrid } from "@/components/StoryGrid";
import { categoryColours } from "@/lib/categoryColors";
import { postViewCounts } from "@/lib/server/trafficStore";
import { cardStats } from "@/lib/text";
import { SITE_NAME, SITE_SHARE_IMAGE } from "@/lib/site";
import { getLikeCounts, getRecentPosts, getWriterPage, listPostParams, parseHandle } from "@/lib/posts";

// The page reads the URL to find the writer, so it may wait for the data. Without this,
// Netlify's on-request prerender of a handle not built ahead of time fails with a blank 500.
export const instant = false;

// A writer's stories as same-size cards, in the home page's category colours.
export async function generateStaticParams() {
  const handles = new Set((await listPostParams()).map((p) => p.handle));
  return [...handles].map((handle) => ({ handle }));
}

async function load(params: PageProps<"/[handle]">["params"]) {
  const handle = parseHandle((await params).handle);
  return handle ? getWriterPage(handle) : null;
}

export async function generateMetadata({ params }: PageProps<"/[handle]">): Promise<Metadata> {
  const page = await load(params);
  if (!page) return { title: "Not available" };
  const { writer } = page;
  const description = `Stories by ${writer.name} on WeAtBlog.`;
  return {
    title: `${writer.name} (@${writer.handle})`,
    description,
    alternates: { canonical: `/@${writer.handle}` },
    openGraph: {
      type: "profile",
      siteName: SITE_NAME,
      url: `/@${writer.handle}`,
      title: writer.name,
      description,
      images: [SITE_SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function WriterPage({ params }: PageProps<"/[handle]">) {
  const page = await load(params);
  if (!page) notFound();
  const { writer, posts } = page;
  // The same category colours as the home page, and the cards' views and likes (all cached)
  const [recent, counts, likes] = await Promise.all([getRecentPosts(50), postViewCounts(), getLikeCounts()]);
  const colours = categoryColours(recent.map((story) => story.post));
  const stats = cardStats(counts, likes, posts.map((post) => post.id));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16">
      <header className="flex items-center gap-4 border-b border-soil/20 pb-8">
        <Avatar name={writer.name} photo={writer.photo} size="size-16" />
        <div className="min-w-0">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-balance text-soil">{writer.name}</h1>
          <p className="mt-1 text-muted">
            @{writer.handle} · {posts.length === 1 ? "1 story" : `${posts.length} stories`}
          </p>
        </div>
      </header>

      <section aria-labelledby="all-stories" className="mt-10">
        <h2 id="all-stories" className="text-xl font-bold text-soil">
          All stories
        </h2>
        {posts.length === 0 ? (
          <p className="mt-3 text-muted">No published stories yet.</p>
        ) : (
          <StoryGrid stories={posts.map((post) => ({ writer, post }))} colours={colours} stats={stats} uniform />
        )}
      </section>
    </main>
  );
}
