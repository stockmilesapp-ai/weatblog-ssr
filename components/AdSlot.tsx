/**
 * Space kept for a future Google AdSense unit, so switching ads on later causes no layout shift.
 * There is no ad code yet: readers see a quiet labelled frame of the final size, so the space reads
 * as intentional instead of as a gap. The AdSense unit will later go inside the frame.
 */
const SIZES = {
  /** In-article, after the post: the standard 300×250 mobile unit. */
  inArticle: { width: 300, height: 250 },
  /** Between stories in a list: the 320×100 large mobile banner. */
  banner: { width: 320, height: 100 },
} as const;

export function AdSlot({ size, className = "my-10" }: { size: keyof typeof SIZES; className?: string }) {
  const { width, height } = SIZES[size];
  return (
    // Empty for now, so screen readers skip it. Remove aria-hidden when a real ad fills it.
    <aside data-ad-slot={size} aria-hidden="true" className={`mx-auto w-full ${className}`} style={{ maxWidth: width }}>
      <p className="mb-1.5 text-xs text-muted">Advertisement</p>
      <div className="w-full rounded-sm border border-line bg-paper" style={{ height }} />
    </aside>
  );
}

/** Where a story list places its banner: after the 3rd story, or at the end of a shorter list. */
export const LIST_AD_AFTER = 3;

/** A banner slot as one row of a story list (`<ul>`). */
export function AdListItem() {
  return (
    <li aria-hidden="true" className="py-6">
      <AdSlot size="banner" className="" />
    </li>
  );
}
