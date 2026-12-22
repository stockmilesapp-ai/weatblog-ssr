// Keep each category assigned to the same palette slot in either theme.
const COLOURS = ["var(--wb-leaf)", "var(--wb-category-blue)", "var(--wb-category-clay)", "var(--wb-category-violet)"] as const;

/** For a fifth category and beyond, and posts with none: the site's muted brown, not a new hue */
export const OTHER_COLOUR = "var(--wb-muted)";

export type CategoryColours = Record<string, string>;

/**
 * Oldest category first (by its first post), so a new category takes the next free colour and
 * never repaints the ones readers already know.
 */
export function categoryColours(posts: { category: string | null; publishedAt: string | null }[]): CategoryColours {
  const first = new Map<string, string>();
  for (const { category, publishedAt } of posts) {
    if (!category) continue;
    const at = publishedAt ?? "";
    const seen = first.get(category);
    if (seen === undefined || at < seen) first.set(category, at);
  }
  const ordered = [...first].sort(([a, at], [b, bt]) => at.localeCompare(bt) || a.localeCompare(b));
  return Object.fromEntries(ordered.map(([name], i) => [name, COLOURS[i] ?? OTHER_COLOUR]));
}

export const colourOf = (colours: CategoryColours, category: string | null) =>
  (category && colours[category]) || OTHER_COLOUR;
