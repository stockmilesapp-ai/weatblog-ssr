import Link from "next/link";

/**
 * One quiet footer for every reader page. Links only to pages that exist.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-3xl flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-4 py-8 text-sm text-muted">
        <p>
          <Link href="/" className="font-logo text-base tracking-[1px] text-soil no-underline" aria-label="WeAtBlog home">
            WeAt Blog
          </Link>
          <span className="ml-2">From Code to Crops</span>
        </p>
        <nav aria-label="Footer" className="flex gap-5">
          <Link href="/" className="inline-block py-1 font-semibold text-leaf underline-offset-4 hover:underline">
            All stories
          </Link>
          <Link href="/story" className="inline-block py-1 font-semibold text-leaf underline-offset-4 hover:underline">
            Story
          </Link>
          <Link href="/privacy" className="inline-block py-1 font-semibold text-leaf underline-offset-4 hover:underline">
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
