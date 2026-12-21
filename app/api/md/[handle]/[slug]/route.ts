import { getPostMarkdown } from "@/lib/postMarkdown";

/**
 * /@veera/some-story.md arrives here (a rewrite in next.config.ts): the story as Markdown, for AI
 * agents and other tools. Search engines index the page itself, not this.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/md/[handle]/[slug]">) {
  const { handle, slug } = await ctx.params;
  const found = await getPostMarkdown(handle, slug);
  if (!found) {
    return new Response("This story isn't available.\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(found.markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": "noindex",
      Link: `<${found.url}>; rel="canonical"`,
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=3600",
    },
  });
}
