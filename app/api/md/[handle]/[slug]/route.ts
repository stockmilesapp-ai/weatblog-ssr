import { getPostMarkdown } from "@/lib/postMarkdown";

/**
 * Both /@veera/some-story.md and a request for text/markdown at the original URL
 * use the same published story, without executing its JavaScript.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/md/[handle]/[slug]">) {
  const { handle, slug } = await ctx.params;
  const found = await getPostMarkdown(handle, slug);
  if (!found) {
    return new Response("This story isn't available.\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", Vary: "Accept" },
    });
  }
  return new Response(found.markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Content-Location": `${found.url}.md`,
      Link: `<${found.url}>; rel="canonical"`,
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=3600",
    },
  });
}
