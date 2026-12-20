// Category colours for story cards. Checked with the dataviz palette validator on white (lightness,
// chroma, colour-blind separation, 3:1 contrast), in this order: leaf, blue, clay, violet. Each
// category keeps its colour whatever is filtered or sorted, so colour never follows a card's rank.
// The category name is always written next to the colour, so colour is never the only cue.
const COLOURS = ["#3f7d3a", "#3b6fb0", "#a35a1a", "#7a52b3"] as const;

/** For a fifth category and beyond, and posts with none: the site's muted brown, not a new hue */
export const OTHER_COLOUR = "#6b5b4a";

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
