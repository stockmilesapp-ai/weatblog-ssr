import { groupByRound, pricePer, quantityLabel, rupees, totals, type LedgerEntry, type Round } from "@/lib/ledger";
import { formatDay } from "@/lib/weFarmAt";
import { RoundDot } from "./RoundDot";

/** One line about a round, for dots and chips: "Round 1 · settled 23 Dec 2026 · Loss − ₹10,150" */
export function roundSummary(round: Round, entries: LedgerEntry[]) {
  const { profit } = totals(entries);
  return `Round ${round.round} · settled ${formatDay(round.settledOn)} · ${profit < 0 ? `Loss − ${rupees(profit)}` : `Profit ${rupees(profit)}`}`;
}

/**
 * How one round ended: the day, how much was sold, its own spent, money in and profit (worked out
 * from its entries, never typed in), per acre, then the farmer's note.
 */
export function RoundBox({ round, entries, acres, children }: { round: Round; entries: LedgerEntry[]; acres: number; children?: React.ReactNode }) {
  const { spent, received, profit } = totals(entries);
  const loss = profit < 0;
  const sold = quantityLabel(round);
  const price = pricePer(round, entries);
  return (
    <article aria-labelledby={`round-${round.id}`} className="rounded-2xl border border-line bg-paper px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <RoundDot round={round} label={`Round ${round.round}`} size="size-7" />
        <h4 id={`round-${round.id}`} className="text-lg font-bold text-soil">
          Round {round.round}
        </h4>
        {round.final && (
          <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-ink ring-1 ring-line">Ended the crop</span>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">
        Settled on {formatDay(round.settledOn)} · {entries.length} {entries.length === 1 ? "entry" : "entries"}
        {sold && ` · Sold ${sold}`}
        {price && ` (${price})`}
      </p>
      <p className={`mt-3 text-2xl font-bold tabular-nums sm:text-3xl ${loss ? "text-danger" : "text-leaf"}`}>
        {loss ? "Loss − " : "Profit "}
        {rupees(profit)}
      </p>
      <p className="mt-1 text-sm text-muted tabular-nums">
        Spent {rupees(spent)} · In {rupees(received)} · {loss ? "− " : ""}
        {rupees(profit / acres)} an acre
      </p>
      {round.note && <p className="mt-4 max-w-prose leading-relaxed whitespace-pre-line text-ink">{round.note}</p>}
      {children}
    </article>
  );
}

/** Every settled round, newest first, as readers see them */
export function RoundList({ rounds, entries, acres }: { rounds: Round[]; entries: LedgerEntry[]; acres: number }) {
  const { inRound } = groupByRound(entries, rounds);
  return (
    <div className="flex flex-col gap-4">
      {[...rounds].reverse().map((r) => (
        <RoundBox key={r.id} round={r} entries={inRound.get(r.id) ?? []} acres={acres} />
      ))}
    </div>
  );
}
