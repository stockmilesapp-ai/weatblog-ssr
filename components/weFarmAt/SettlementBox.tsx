import { quantityLabel, rupees, totals, type LedgerEntry, type Settlement } from "@/lib/ledger";
import { formatDay } from "@/lib/weFarmAt";

const ONE = { bags: "bag", quintals: "quintal", kg: "kg", tonnes: "tonne" } as Record<string, string>;

/**
 * How the season ended: the day, how much was sold, and the profit worked out from the ledger
 * (never typed in, so it always agrees with the entries), then the farmer's note.
 */
export function SettlementBox({ settlement, entries, acres }: { settlement: Settlement; entries: LedgerEntry[]; acres: number }) {
  const { profit } = totals(entries);
  const loss = profit < 0;
  const sales = entries.filter((e) => e.kind === "in" && e.category === "sale").reduce((sum, e) => sum + e.amount, 0);
  const sold = quantityLabel(settlement);
  const price = settlement.quantity && sales > 0 ? `about ${rupees(sales / settlement.quantity)} a ${ONE[settlement.unit] ?? settlement.unit}` : "";
  return (
    <div className="rounded-2xl border border-line bg-paper px-5 py-5 sm:px-6">
      <p className="text-sm text-muted">
        Settled on {formatDay(settlement.settledOn)}
        {sold && ` · Sold ${sold}`}
        {price && ` (${price})`}
      </p>
      <p className={`mt-2 text-2xl font-bold tabular-nums sm:text-3xl ${loss ? "text-danger" : "text-leaf"}`}>
        {loss ? "Loss " : "Profit "}
        {loss && "− "}
        {rupees(profit)}
      </p>
      <p className="mt-1 text-sm text-muted tabular-nums">
        {loss ? "− " : ""}
        {rupees(profit / acres)} an acre, from the ledger
      </p>
      {settlement.note && <p className="mt-4 max-w-prose leading-relaxed whitespace-pre-line text-ink">{settlement.note}</p>}
    </div>
  );
}
