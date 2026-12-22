import type { MetadataRoute } from "next";
import { getJournals } from "@/lib/cropJournals";
import { getAllStories } from "@/lib/siteIndex";
import { SITE_URL } from "@/lib/site";

/** /sitemap.xml: every page a reader can open, so search engines and agents don't have to guess */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [stories, journals] = await Promise.all([getAllStories(), getJournals(500)]);
  const url = (path: string) => new URL(path, SITE_URL).href;
  const newest = stories[0]?.post.publishedAt;
  const writers = new Map<string, string | null>();
  for (const { writer, post } of stories) if (!writers.has(writer.handle)) writers.set(writer.handle, post.publishedAt);
  return [
    { url: url("/"), lastModified: newest ?? undefined },
    { url: url("/story") },
    { url: url("/privacy") },
    { url: url("/we-farm-at"), lastModified: journals[0]?.createdAt ?? undefined },
    ...journals.map((j) => ({ url: url(`/we-farm-at/${j.id}`), lastModified: j.createdAt ?? undefined })),
    ...[...writers].map(([handle, latest]) => ({ url: url(`/@${handle}`), lastModified: latest ?? undefined })),
    ...stories.map(({ writer, post }) => ({
      url: url(`/@${writer.handle}/${post.slug}`),
      lastModified: post.publishedAt ?? undefined,
    })),
  ];
}
