import type { MetadataRoute } from "next";
import { getAllStories } from "@/lib/siteIndex";
import { SITE_URL } from "@/lib/site";

/** /sitemap.xml: every page a reader can open, so search engines and agents don't have to guess */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const stories = await getAllStories();
  const url = (path: string) => new URL(path, SITE_URL).href;
  const newest = stories[0]?.post.publishedAt;
  const writers = new Map<string, string | null>();
  for (const { writer, post } of stories) if (!writers.has(writer.handle)) writers.set(writer.handle, post.publishedAt);
  return [
    { url: url("/"), lastModified: newest ?? undefined },
    { url: url("/story") },
    { url: url("/privacy") },
    ...[...writers].map(([handle, latest]) => ({ url: url(`/@${handle}`), lastModified: latest ?? undefined })),
    ...stories.map(({ writer, post }) => ({
      url: url(`/@${writer.handle}/${post.slug}`),
      lastModified: post.publishedAt ?? undefined,
    })),
  ];
}
