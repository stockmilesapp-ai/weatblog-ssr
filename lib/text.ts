/** Mostly Telugu text gets lang="te": looser lines, and the right voice in screen readers. */
export function isTelugu(text: string) {
  const telugu = text.match(/[ఀ-౿]/g)?.length ?? 0;
  const latin = text.match(/[a-z]/gi)?.length ?? 0;
  return telugu > latin;
}

const DATE = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** "12 Dec 2026", in India time, so the server and the browser agree. */
export function formatDate(iso: string | null) {
  return iso ? DATE.format(new Date(iso)) : "";
}

/** "farming" → "Farming", "personal-finance" → "Personal finance"; no category → "Other" */
export function categoryLabel(category: string | null) {
  if (!category) return "Other";
  const words = category.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A card's counts: only the ones above zero, so a new story shows none */
export type CardStats = Record<string, { views?: number; likes?: number }>;

/**
 * The counts for the cards on a page, from all-time views and like totals: only these posts,
 * and only counts above zero.
 */
export function cardStats(views: Record<string, number>, likes: Record<string, number>, ids: Iterable<string>) {
  const stats: CardStats = {};
  for (const id of ids) {
    const entry = { ...(views[id] > 0 && { views: views[id] }), ...(likes[id] > 0 && { likes: likes[id] }) };
    if (entry.views || entry.likes) stats[id] = entry;
  }
  return stats;
}

const COMPACT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const FULL = new Intl.NumberFormat("en");

/** 1234 → "1.2k" on the card */
export const shortCount = (n: number) => COMPACT.format(n).toLowerCase();

/** { views: 1234, likes: 1 } → "1,234 views, 1 like", for screen readers */
export function spokenStats({ views, likes }: { views?: number; likes?: number }) {
  const parts = [];
  if (views) parts.push(`${FULL.format(views)} ${views === 1 ? "view" : "views"}`);
  if (likes) parts.push(`${FULL.format(likes)} ${likes === 1 ? "like" : "likes"}`);
  return parts.join(", ");
}
