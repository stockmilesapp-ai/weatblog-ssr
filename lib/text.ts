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

/** Counts under this are not shown: "2 views" makes a new story look unread. */
export const MIN_SHOWN_VIEWS = 10;

/**
 * Only the counts a card shows, for the posts on a page: none under MIN_SHOWN_VIEWS, so the
 * smaller numbers never reach the browser.
 */
export function shownViews(counts: Record<string, number>, ids: Iterable<string>) {
  const shown: Record<string, number> = {};
  for (const id of ids) if ((counts[id] ?? 0) >= MIN_SHOWN_VIEWS) shown[id] = counts[id];
  return shown;
}

const COMPACT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const FULL = new Intl.NumberFormat("en");

/** 1234 → { short: "1.2k views", full: "1,234 views" }: short on the card, full for screen readers */
export function viewsLabel(n: number) {
  return { short: `${COMPACT.format(n).toLowerCase()} views`, full: `${FULL.format(n)} views` };
}
