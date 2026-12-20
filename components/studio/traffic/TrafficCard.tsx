"use client";

import Link from "next/link";
import type { TrafficRange } from "@/lib/client/studioTraffic";
import { addTotals, emptyTotals } from "@/lib/traffic";

export type TrafficLoad = { data: TrafficRange } | { failed: true } | null;

/** The Dashboard's visitor card, for the site owner: today, the last 7 days and all time. */
export function TrafficCard({ loaded }: { loaded: TrafficLoad }) {
  const last7 = loaded && "data" in loaded ? loaded.data.days.slice(-7).reduce((a, d) => addTotals(a, d.totals), emptyTotals()) : null;
  return (
    <section aria-labelledby="traffic-card" className="mt-6 rounded-sm border border-line bg-paper/60 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="traffic-card" className="text-sm font-semibold text-muted">
          Visitors
        </h2>
        <Link href="/studio/traffic" className="text-sm font-semibold text-leaf underline-offset-4 hover:underline">
          See traffic
        </Link>
      </div>
      {!loaded ? (
        <p className="mt-3 text-sm text-muted" role="status">
          Loading…
        </p>
      ) : "failed" in loaded ? (
        <p className="mt-3 text-sm text-muted" role="alert">
          Couldn&apos;t load the visitor counts.
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-3 gap-3">
          <Figure label="Today" totals={loaded.data.days.at(-1)!.totals} />
          <Figure label="Last 7 days" totals={last7!} />
          <Figure label="All time" totals={loaded.data.total} />
        </dl>
      )}
    </section>
  );
}

function Figure({ label, totals }: { label: string; totals: { visitors: number; views: number; reads: number } }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="block text-2xl font-bold text-ink">{totals.visitors.toLocaleString("en-IN")}</span>
        <span className="block text-xs text-muted">
          {totals.views.toLocaleString("en-IN")} views · {totals.reads.toLocaleString("en-IN")} reads
        </span>
      </dd>
    </div>
  );
}
