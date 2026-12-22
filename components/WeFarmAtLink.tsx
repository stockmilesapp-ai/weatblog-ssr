"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WE_FARM_AT_PATH } from "@/lib/weFarmAt";


/**
 * The ledger-navy "We Farm At" button in the site header. "Farm" is larger than "We" and "At".
 * On any We Farm At page it gets a ring and aria-current, so readers can see where they are.
 */
export function WeFarmAtButton({ current = false }: { current?: boolean }) {
  return (
    <Link
      href={WE_FARM_AT_PATH}
      aria-label="We Farm At"
      aria-current={current ? "page" : undefined}
      className="inline-flex h-9 shrink-0 items-baseline gap-1 rounded-lg bg-ledger px-3 leading-9 text-on-ledger no-underline transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 aria-[current=page]:ring-2 aria-[current=page]:ring-ledger aria-[current=page]:ring-offset-2 aria-[current=page]:ring-offset-surface pointer-coarse:h-10 pointer-coarse:leading-10"
    >
      <span className="text-xs font-semibold">We</span>
      <span className="text-base font-extrabold">Farm</span>
      <span className="text-xs font-semibold">At</span>
    </Link>
  );
}

/** Reads the address to mark the current page. The header puts it in Suspense (see SiteHeader). */
export function WeFarmAtLink() {
  const path = usePathname();
  const current = path === WE_FARM_AT_PATH || path.startsWith(`${WE_FARM_AT_PATH}/`);
  return <WeFarmAtButton current={current} />;
}
