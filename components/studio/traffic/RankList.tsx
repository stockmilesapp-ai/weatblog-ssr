export type RankRow = {
  key: string;
  label: string;
  value: number;
  /** A second, quieter figure after the value, such as "3 read" */
  note?: string;
  lang?: string;
};

/**
 * A ranked list: name, a bar on one shared baseline, and the number. One hue; the biggest first.
 * Rows past `max` are folded into "Other".
 */
export function RankList({
  title,
  rows,
  max = 8,
  empty = "Nothing yet.",
}: {
  title: string;
  rows: RankRow[];
  max?: number;
  empty?: string;
}) {
  const sorted = [...rows].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const shown = sorted.slice(0, max);
  const rest = sorted.slice(max).reduce((n, r) => n + r.value, 0);
  if (rest > 0) shown.push({ key: "__other", label: "Other", value: rest });
  const top = shown[0]?.value ?? 0;

  return (
    <section className="min-w-0">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {shown.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {shown.map((r) => (
            <li key={r.key} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span lang={r.lang} className="min-w-0 truncate text-ink" title={r.label}>
                  {r.label}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-ink">{r.value.toLocaleString("en-IN")}</span>
                  {r.note && <span className="ms-1.5 text-xs text-muted">{r.note}</span>}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-line/60" aria-hidden="true">
                <div className="h-2 rounded-full bg-leaf" style={{ width: `${Math.max((r.value / top) * 100, 2)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
