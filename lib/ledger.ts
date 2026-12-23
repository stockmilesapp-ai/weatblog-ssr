// A crop journal's ledger: types, categories and sums shared by the server page and the owner's
// form in the browser. The rules (firestore.rules, cropJournals/{id}/entries) check the same limits.

export type EntryKind = "out" | "in";

export type LedgerEntry = {
  id: string;
  /** "2026-06-25" */
  date: string;
  kind: EntryKind;
  category: string;
  item: string;
  /** Whole rupees */
  amount: number;
  /** The farmer's experience with this expense or sale */
  note: string;
};

export type EntryInput = Omit<LedgerEntry, "id">;

export const LEDGER_LIMITS = { item: 80, note: 2000, maxAmount: 10_000_000 } as const;

export const CATEGORIES: Record<EntryKind, { value: string; label: string }[]> = {
  out: [
    { value: "seeds", label: "Seeds" },
    { value: "fertiliser", label: "Fertiliser" },
    { value: "sprays", label: "Sprays" },
    { value: "labour", label: "Labour" },
    { value: "machinery", label: "Machinery" },
    { value: "water", label: "Water" },
    { value: "transport", label: "Transport" },
    { value: "lease", label: "Land lease" },
    { value: "other", label: "Other" },
  ],
  in: [
    { value: "sale", label: "Sale" },
    { value: "subsidy", label: "Subsidy" },
    { value: "other", label: "Other" },
  ],
};

export const categoryLabel = (kind: EntryKind, category: string) =>
  CATEGORIES[kind].find((c) => c.value === category)?.label ?? "Other";

/** Oldest first, as the season went */
export const byDate = (a: LedgerEntry, b: LedgerEntry) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

export function totals(entries: LedgerEntry[]) {
  let spent = 0;
  let received = 0;
  for (const e of entries) {
    if (e.kind === "in") received += e.amount;
    else spent += e.amount;
  }
  return { spent, received, profit: received - spent };
}

/** 148000 → "₹1,48,000" (Indian grouping) */
export const rupees = (amount: number) => `₹${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;

/** A Firestore document's fields as an entry, or null when they don't make one */
export function toEntry(id: string, data: Record<string, unknown>): LedgerEntry | null {
  const kind = data.kind === "in" ? "in" : data.kind === "out" ? "out" : null;
  const amount = typeof data.amount === "number" ? data.amount : NaN;
  if (!kind || !(amount > 0) || typeof data.date !== "string" || typeof data.item !== "string") return null;
  return {
    id,
    date: data.date,
    kind,
    category: typeof data.category === "string" ? data.category : "other",
    item: data.item,
    amount,
    note: typeof data.note === "string" ? data.note : "",
  };
}
