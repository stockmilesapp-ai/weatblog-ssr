import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodePost } from "@/components/codePost/CodePost";
import { Comments } from "@/components/comments/Comments";
import { LikeButton } from "@/components/LikeButton";
import { PostActionBar } from "@/components/PostActionBar";
import { ShareButtons } from "@/components/ShareButtons";
import { NextLesson } from "@/components/NextLesson";
import { MoreFromWriter, WriterCard } from "@/components/PostEnd";
import { categoryColours } from "@/lib/categoryColors";
import { getLikeCounts, getPostPage, getRecentPosts, listPostParams, parseHandle, type PostPage as PostData } from "@/lib/posts";
import { postViewCounts } from "@/lib/server/trafficStore";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { cardStats, formatDate } from "@/lib/text";

// The page reads the URL to find the post, so it may wait for the data. Without this,
// Netlify's on-request prerender of a post not built ahead of time fails with a blank 500.
export const instant = false;

// Recent posts are built ahead of time; any other post is built on its first visit.
export async function generateStaticParams() {
  return listPostParams();
}

type Params = PageProps<"/[handle]/[slug]">["params"];

/** Cached, so the metadata and the page share one Firestore read. */
async function load(params: Params) {
  const { handle: segment, slug } = await params;
  const handle = parseHandle(segment);
  return handle ? getPostPage(handle, slug) : null;
}

const postPath = (page: PostData) => `/@${page.writer.handle}/${page.post.slug}`;
// The writer's own share image, or else a card made from the title (app/og/[handle]/[slug])
const imagePath = (page: PostData) =>
  page.post.shareImageId ? `/img/${page.post.shareImageId}` : `/og/${page.writer.handle}/${page.post.slug}`;

/** What Google and WhatsApp read: title, description, image, canonical link. */
export async function generateMetadata({ params }: PageProps<"/[handle]/[slug]">): Promise<Metadata> {
  const page = await load(params);
  if (!page) return { title: "Not available" };
  const { writer, post } = page;
  const image = imagePath(page);
  return {
    title: post.title,
    description: post.excerpt || undefined,
    authors: [{ name: writer.name, url: `/@${writer.handle}` }],
    alternates: {
      canonical: postPath(page),
      // The same story as Markdown, for AI agents (app/api/md)
      types: { "text/markdown": [{ url: `${postPath(page)}.md`, title: `${post.title} (Markdown)` }] },
    },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      url: postPath(page),
      title: post.title,
      description: post.excerpt || undefined,
      locale: post.telugu ? "te_IN" : "en_IN",
      publishedTime: post.publishedAt ?? undefined,
      // Open Graph wants a full URL here; metadataBase does not apply to this field
      authors: [new URL(`/@${writer.handle}`, SITE_URL).href],
      images: [{ url: image, alt: post.title }],
    },
    twitter: { card: "summary_large_image" },
  };
}

/** Structured data, so search engines know this is an article, by whom and when. */
function articleJsonLd(page: PostData) {
  const { writer, post } = page;
  const image = imagePath(page);
  const json = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt || undefined,
    inLanguage: post.telugu ? "te" : "en",
    datePublished: post.publishedAt ?? undefined,
    url: new URL(postPath(page), SITE_URL).href,
    mainEntityOfPage: new URL(postPath(page), SITE_URL).href,
    image: new URL(image, SITE_URL).href,
    author: { "@type": "Person", name: writer.name, url: new URL(`/@${writer.handle}`, SITE_URL).href },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL.href },
  };
  // "<" escaped, so text in a title can't close the script tag
  return JSON.stringify(json).replace(/</g, "\\u003c");
}

export default async function PostPage({ params }: PageProps<"/[handle]/[slug]">) {
  const page = await load(params);
  if (!page) notFound();
  const { writer, post, content, next, more } = page;
  // The same category colours as the home page, and views and likes for this post and its cards
  // (all cached)
  const [recent, counts, likeCounts] = await Promise.all([getRecentPosts(50), postViewCounts(), getLikeCounts()]);
  const likes = likeCounts[post.id] ?? 0;
  const shareUrl = new URL(postPath(page), SITE_URL).href;
  const colours = categoryColours(recent.map((story) => story.post));
  const stats = cardStats(counts, likeCounts, more.map((card) => card.id));

  return (
    <main className="flex-1">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleJsonLd(page) }} />
      <nav aria-label="Breadcrumb" className="mx-auto flex max-w-[44rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-4 text-sm">
        <Link
          href={`/@${writer.handle}`}
          className="inline-block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          ← {writer.name}
        </Link>
        <span className="text-muted">{formatDate(post.publishedAt)} · {post.minutes} min read</span>
      </nav>

      {/* The writer's own design, full width, with its own title: no site title header.
          overflow-x-clip: nothing wide inside the post can make the page scroll sideways. */}
      <article data-reading-area="" className="overflow-x-clip">
        {/* @property does nothing inside a shadow root; registered on the page it reaches the post. */}
        {content.propertyCss && <style>{content.propertyCss}</style>}
        <CodePost key={post.id} markup={content.markup} script={content.script} blocks={page.blocks} />
        {/* The end of the post, for counting reads (components/traffic/TrafficBeacon) */}
        <div data-traffic-post={post.id} aria-hidden="true" />
      </article>

      {/* Floats while the post is read; steps aside when the row above comments is in view */}
      <PostActionBar postId={post.id} initialLikes={likes} url={shareUrl} title={post.title} endId="post-actions" />

      <div className="mx-auto max-w-[44rem] px-4 pb-16">
        {/* Like, share and comments first, while the post is fresh. Small top margin: the
            writer's design already ends with its own bottom padding. */}
        <div className="mt-2 flex flex-col gap-4 border-t border-line pt-6">
          <div id="post-actions" className="flex flex-wrap items-center gap-3">
            <LikeButton postId={post.id} initialLikes={likes} />
            <ShareButtons url={shareUrl} title={post.title} />
          </div>
          <Comments target={{ collection: "posts", id: post.id }} ownerUid={writer.uid} closed={post.commentsClosed} />
        </div>
        <div className="mt-10">
          <WriterCard writer={writer} />
        </div>
        {next && <NextLesson handle={writer.handle} post={next} />}
        <MoreFromWriter writer={writer} posts={more} colours={colours} stats={stats} />
      </div>
    </main>
  );
}
