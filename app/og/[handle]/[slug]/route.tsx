import { getPostPage } from "@/lib/posts";
import { SITE_TAGLINE } from "@/lib/site";
import { hasTelugu, shareImage } from "@/lib/shareImage";

/**
 * A post's share picture when the writer hasn't set one: its title on the site's card.
 * /og/veera/<slug> (no @). Unknown posts get the brand card's text, never an error page.
 * A title with Telugu in it can't be drawn (lib/shareImage), so it gets the tagline instead;
 * share previews still show the real title as text next to the picture.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ handle: string; slug: string }> }) {
  const { handle, slug } = await params;
  const page = /^[a-z0-9_]{3,30}$/.test(handle) && /^[a-z0-9-]{1,80}$/.test(slug) ? await getPostPage(handle, slug) : null;
  if (!page) return shareImage({ title: SITE_TAGLINE });
  const { post, writer } = page;
  const title = post.title || "Untitled";
  const drawable = !hasTelugu(title) && !hasTelugu(writer.name);
  return shareImage({
    title: drawable ? title : SITE_TAGLINE,
    subtitle: drawable ? `by ${writer.name}` : "A story in Telugu",
    footer: `${post.minutes} min read`,
  });
}
