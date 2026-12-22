import Link from "next/link";
import { Suspense } from "react";
import { AppearanceMenu } from "./Appearance";
import { WeFarmAtButton, WeFarmAtLink } from "./WeFarmAtLink";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
        <Link href="/" className="flex shrink-0 items-center gap-4" aria-label="WeAtBlog home">
          <span className="font-logo text-xl text-soil sm:text-2xl">WeAt Blog</span>
          <span className="hidden border-l border-line pl-4 font-editorial text-base text-muted italic md:inline">From Code to Crops</span>
        </Link>
        <nav aria-label="Site" className="flex items-center gap-2 sm:gap-5">
          {/* usePathname waits for the address on pages like /@handle, so the plain button stands in */}
          <Suspense fallback={<WeFarmAtButton />}>
            <WeFarmAtLink />
          </Suspense>
          <Link href="/story" className="py-2 text-sm font-semibold text-leaf underline-offset-4 hover:underline">Story</Link>
          <AppearanceMenu />
        </nav>
      </div>
    </header>
  );
}
