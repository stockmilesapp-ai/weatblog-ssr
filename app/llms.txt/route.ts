import { getAllStories } from "@/lib/siteIndex";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * /llms.txt (llmstxt.org): a short guide for AI tools: what the site is, and every story with a
 * link to its Markdown version.
 */
export async function GET() {
  const stories = await getAllStories();
  const url = (path: string) => new URL(path, SITE_URL).href;
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Stories are written in English, Telugu or both. Each link below returns Markdown.",
    "You can also fetch the original story URL with an Accept header of text/markdown.",
    "The HTML page includes the story text in [data-reader-copy] without running JavaScript.",
    "",
    "## Stories",
    "",
    ...stories.map(({ writer, post }) => {
      const path = `/@${writer.handle}/${post.slug}`;
      const note = [writer.name, post.excerpt].filter(Boolean).join(": ").replace(/\s+/g, " ").trim();
      return `- [${post.title.replace(/[[\]]/g, "")}](${url(`${path}.md`)})${note ? `: ${note}` : ""}`;
    }),
    "",
    "## About",
    "",
    `- [The story behind ${SITE_NAME}](${url("/story")})`,
    `- [Privacy](${url("/privacy")})`,
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400",
    },
  });
}
