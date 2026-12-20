// Shared by the server page and the browser list, so not in a "use client" file.
import type { CategoryOption } from "@/components/home/CategorySelect";
import { colourOf, type CategoryColours } from "@/lib/categoryColors";
import type { RecentPost } from "@/lib/posts";

/** The categories of these stories, in the same order as their colours, "Other" last */
export function categoryOptions(stories: RecentPost[], colours: CategoryColours): CategoryOption[] {
  const counts = new Map<string | null, number>();
  for (const { post } of stories) counts.set(post.category, (counts.get(post.category) ?? 0) + 1);
  const known = Object.keys(colours).filter((c) => counts.has(c));
  const names: (string | null)[] = counts.has(null) ? [...known, null] : known;
  return names.map((name) => ({ name, count: counts.get(name) ?? 0, colour: colourOf(colours, name) }));
}

