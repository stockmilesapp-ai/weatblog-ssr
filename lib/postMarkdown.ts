import "server-only";
import { cacheLife } from "next/cache";
import { getPostPage, POST_LIFE } from "@/lib/posts";
import { toMarkdown } from "@/lib/markdown";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { categoryLabel, formatDate } from "@/lib/text";

/**
 * A post as plain Markdown, for AI agents and other tools (served at /@handle/slug.md through a
 * rewrite in next.config.ts). Made from the same plain copy the page carries (lib/readerCopy).
 * Null when there is no such published post.
 */
export async function getPostMarkdown(handle: string, slug: string): Promise<{ markdown: string; url: string } | null> {
  "use cache";
  cacheLife(POST_LIFE);

  const page = await getPostPage(handle, slug);
  if (!page) return null;
  const { writer, post, content } = page;
  const url = new URL(`/@${writer.handle}/${post.slug}`, SITE_URL);
  const facts = [
    `By ${writer.name}`,
    post.publishedAt ? formatDate(post.publishedAt) : null,
    `${post.minutes} min read`,
    post.category ? categoryLabel(post.category) : null,
  ].filter(Boolean);
  const body = toMarkdown(content.readerHtml, url);
  const markdown = [
    `# ${post.title}`,
    facts.join(" · "),
    `Source: ${url.href}`,
    post.excerpt ? `> ${post.excerpt}` : null,
    "---",
    body || "*This story has no text version yet.*",
    "---",
    `From ${SITE_NAME}. Comments, likes and the designed page: ${url.href}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { markdown: `${markdown}\n`, url: url.href };
}
