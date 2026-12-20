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
