import "server-only";
import { cacheLife } from "next/cache";
import { getRecentPosts, POST_LIFE, type RecentPost } from "@/lib/posts";

/** Every published story, newest first, for llms.txt and the sitemap (cached like the home page) */
export async function getAllStories(): Promise<RecentPost[]> {
  "use cache";
  cacheLife(POST_LIFE);
  return getRecentPosts(500);
}
