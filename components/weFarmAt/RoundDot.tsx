import type { Round } from "@/lib/ledger";

/**
 * A round's mark: its number on its colour (colours repeat after six; the number never does).
 * An entry still in the open round gets an empty dashed circle. `label` is read by screen readers
 * and shown on hover.
 */
export function RoundDot({ round, label, size = "size-6" }: { round: Round | null; label: string; size?: string }) {
  if (!round) {
    return (
      <span
        role="img"
        aria-label={label}
        title={label}
        className={`inline-block shrink-0 rounded-full border-[1.5px] border-dashed border-muted/70 ${size}`}
      />
    );
  }
  const slot = ((round.round - 1) % 6) + 1;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      style={{ backgroundColor: `var(--wb-round-${slot})`, color: `var(--wb-on-round-${slot})` }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full text-[11px] leading-none font-bold tabular-nums ${size}`}
    >
      <span aria-hidden="true">{round.round}</span>
    </span>
  );
}
