"use client";

import { useState } from "react";
import type { TrafficDay } from "@/lib/client/studioTraffic";

const SHORT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const LONG = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const at = (day: string) => new Date(`${day}T12:00:00+05:30`);

/** A clean top for the axis: 1, 2, 5 × 10ⁿ */
function niceMax(value: number) {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * step >= value) return m * step;
  return 10 * step;
}

/**
 * Visitors per day as columns, one hue (leaf). Each column is focusable and shows that day's
 * visitors, views and reads; the same numbers are in the table below the chart.
 */
export function DayChart({ days }: { days: TrafficDay[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...days.map((d) => d.totals.visitors), 0));
  const ticks = [max, max / 2, 0];
  const shown = active === null ? null : days[active];
  const labelEvery = days.length <= 7 ? 1 : days.length <= 30 ? 7 : 15;

  return (
    <figure className="m-0">
      <figcaption className="text-sm font-semibold text-ink">Visitors per day</figcaption>
      <div className="mt-3 flex gap-2">
        {/* y-axis ticks */}
        <div className="relative h-44 w-8 shrink-0 text-right text-xs text-muted tabular-nums" aria-hidden="true">
          {ticks.map((t, i) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 leading-none"
              style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
            >
              {Math.round(t).toLocaleString("en-IN")}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* hairline grid */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-44" aria-hidden="true">
            {ticks.map((t, i) => (
              <div key={t} className="absolute inset-x-0 border-t border-line" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
            ))}
          </div>

          <div className="relative flex h-44 items-end gap-[2px]" role="list" aria-label="Visitors per day" onPointerLeave={() => setActive(null)}>
            {days.map((d, i) => {
              const height = (d.totals.visitors / max) * 100;
              return (
                <button
                  key={d.day}
                  type="button"
                  role="listitem"
                  aria-label={`${LONG.format(at(d.day))}: ${d.totals.visitors} visitors, ${d.totals.views} views, ${d.totals.reads} reads`}
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="group flex h-full min-w-0 flex-1 cursor-default items-end justify-center focus:outline-none"
                >
                  {d.totals.visitors > 0 && (
                    <span
                      className={`block w-full max-w-6 rounded-t-[4px] ${active === i ? "bg-leaf/75" : "bg-leaf"} group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-leaf`}
                      style={{ height: `${height}%` }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* x-axis: a few dates, so they never crowd */}
          <div className="mt-1.5 flex gap-[2px] text-xs text-muted" aria-hidden="true">
            {days.map((d, i) => (
              <span key={d.day} className="relative min-w-0 flex-1 text-center">
                {(i % labelEvery === 0 || i === days.length - 1) && (days.length - 1 - i >= labelEvery / 2 || i === days.length - 1) ? (
                  <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{SHORT.format(at(d.day))}</span>
                ) : null}
                &nbsp;
              </span>
            ))}
          </div>

          {shown && (
            <div
              className="pointer-events-none absolute top-0 z-10 w-max -translate-x-1/2 rounded-sm border border-line bg-surface px-3 py-2 text-xs shadow-sm"
              style={{ left: `${((active! + 0.5) / days.length) * 100}%` }}
              role="status"
            >
              <p className="font-semibold text-ink">{LONG.format(at(shown.day))}</p>
              <p className="mt-1 text-ink">
                <strong className="text-sm tabular-nums">{shown.totals.visitors}</strong> visitors
              </p>
              <p className="text-muted tabular-nums">
                {shown.totals.views} views · {shown.totals.reads} reads
              </p>
            </div>
          )}
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-leaf">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-1.5 pe-3 font-semibold">Day</th>
                <th scope="col" className="px-3 py-1.5 text-right font-semibold">Visitors</th>
                <th scope="col" className="px-3 py-1.5 text-right font-semibold">Views</th>
                <th scope="col" className="py-1.5 ps-3 text-right font-semibold">Reads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...days].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="py-1.5 pe-3 text-ink">{LONG.format(at(d.day))}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{d.totals.visitors}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{d.totals.views}</td>
                  <td className="py-1.5 ps-3 text-right tabular-nums">{d.totals.reads}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
