import Link from "next/link";

/**
 * One header for every reader page: the logo, linking home, and the Story link.
 * Sticky, so code-post "#section" links can leave room for it (the old app looks for header.sticky).
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-cream">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="font-logo text-xl tracking-[1px] text-soil no-underline"
          aria-label="WeAtBlog home"
        >
          WeAt Blog
        </Link>
        <Link
          href="/story"
          className="inline-block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          Story
        </Link>
      </div>
    </header>
  );
}
