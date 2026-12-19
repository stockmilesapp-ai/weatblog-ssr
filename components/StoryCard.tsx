import Link from "next/link";

/** The plane on the route line, drawn rather than an emoji so it takes the site's colour. */
function PlaneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0 fill-current">
      <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
    </svg>
  );
}

/**
 * The one promo on the site, after each post: the writer's own story instead of an ad.
 * The whole card is one link. Points to the writer's page until the /story page exists.
 */
export function StoryCard() {
  return (
    <Link
      href="/@veera"
      className="group block rounded-sm border border-line bg-paper px-5 py-5 no-underline"
    >
      <span className="block text-lg font-bold leading-snug text-soil">The WeAtBlog Story</span>
      <span className="mt-1 block text-ink/80">From writing code to growing crops.</span>
      <span
        className="mt-4 flex items-center gap-3 text-sm font-semibold text-ink"
        aria-label="From New York City to Andhra Pradesh"
      >
        <span className="shrink-0" aria-hidden="true">
          New York City
        </span>
        <span className="flex min-w-10 flex-1 items-center gap-1 text-soil" aria-hidden="true">
          <span className="flex-1 border-t-2 border-dashed border-soil/40" />
          <PlaneIcon />
          <span className="flex-1 border-t-2 border-dashed border-soil/40" />
        </span>
        <span className="shrink-0 text-leaf" aria-hidden="true">
          Andhra Pradesh
        </span>
      </span>
      <span className="mt-4 inline-block py-1 text-sm font-semibold text-leaf group-hover:underline group-hover:underline-offset-4">
        Read Veera&apos;s stories <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
