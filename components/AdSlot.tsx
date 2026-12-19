/**
 * Space kept for a future Google AdSense unit, so switching ads on later causes no layout shift.
 * There is no ad code yet. In production the box is empty; in development it is outlined so you can see it.
 */
const SIZES = {
  /** In-article, between blocks: the standard 300×250 mobile unit. */
  inArticle: { width: 300, height: 250 },
  /** Below the post, before comments. */
  banner: { width: 320, height: 100 },
} as const;

export function AdSlot({ size }: { size: keyof typeof SIZES }) {
  const { width, height } = SIZES[size];
  const dev = process.env.NODE_ENV === "development";
  return (
    <div
      data-ad-slot={size}
      aria-hidden="true"
      className="mx-auto my-8 flex items-center justify-center"
      style={{ width: "100%", maxWidth: width, height }}
    >
      {dev && (
        <span className="flex size-full items-center justify-center border border-dashed border-line text-xs text-muted">
          Ad slot {width}×{height}
        </span>
      )}
    </div>
  );
}
