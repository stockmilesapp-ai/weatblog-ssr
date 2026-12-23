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
  /** The round (settlement) it belongs to; "" while it is in the open round */
  settlementId: string;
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
    settlementId: typeof data.settlementId === "string" ? data.settlementId : "",
  };
}

// ---------- rounds: each settlement closes one ----------

export const UNITS = [
  { value: "bags", label: "bags" },
  { value: "quintals", label: "quintals" },
  { value: "kg", label: "kg" },
  { value: "tonnes", label: "tonnes" },
] as const;

/** What the farmer writes when settling a round */
export type RoundInput = {
  round: number;
  /** "2026-11-05" */
  settledOn: string;
  /** How much was sold, when the farmer said; with a unit */
  quantity: number | null;
  unit: string;
  note: string;
  /** This round ended the crop */
  final: boolean;
};

export type Round = RoundInput & { id: string };

export function toRound(id: string, data: Record<string, unknown>): Round | null {
  if (typeof data.settledOn !== "string" || typeof data.round !== "number") return null;
  const quantity = typeof data.quantity === "number" && data.quantity > 0 ? data.quantity : null;
  return {
    id,
    round: data.round,
    settledOn: data.settledOn,
    quantity,
    unit: quantity && typeof data.unit === "string" ? data.unit : "",
    note: typeof data.note === "string" ? data.note : "",
    final: data.final === true,
  };
}

export const byRound = (a: Round, b: Round) => a.round - b.round || a.settledOn.localeCompare(b.settledOn);

/** 42, "bags" → "42 bags"; 12.5, "quintals" → "12.5 quintals" */
export const quantityLabel = (r: Pick<Round, "quantity" | "unit">) =>
  r.quantity ? `${r.quantity.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${r.unit}` : "";

const ONE: Record<string, string> = { bags: "bag", quintals: "quintal", kg: "kg", tonnes: "tonne" };

/** "about ₹119 a kg": the round's sales (not subsidies) over what was sold, when both are known */
export function pricePer(round: Pick<Round, "quantity" | "unit">, entries: LedgerEntry[]) {
  const sales = entries.filter((e) => e.kind === "in" && e.category === "sale").reduce((sum, e) => sum + e.amount, 0);
  return round.quantity && sales > 0 ? `about ${rupees(sales / round.quantity)} a ${ONE[round.unit] ?? round.unit}` : "";
}

/**
 * Each round's entries, and the open round's (entries not in any round). An entry whose round no
 * longer exists counts as open: the rules can't stop that happening, so the page copes with it.
 */
export function groupByRound(entries: LedgerEntry[], rounds: Round[]) {
  const ids = new Set(rounds.map((r) => r.id));
  const inRound = new Map<string, LedgerEntry[]>(rounds.map((r) => [r.id, []]));
  const open: LedgerEntry[] = [];
  for (const e of entries) {
    if (e.settlementId && ids.has(e.settlementId)) inRound.get(e.settlementId)!.push(e);
    else open.push(e);
  }
  return { inRound, open };
}

/** The journal's crop has ended when one of its rounds was settled as the last */
export const hasEnded = (rounds: Round[]) => rounds.some((r) => r.final);

/**
 * Where the crop stands. Ended once the farmer settled the last round; otherwise Completed the day
 * after the expected end of the crop, Growing until then. Worked out from the dates, so nothing has
 * to change it on a timer.
 */
export type Phase = "growing" | "completed" | "ended";
export const phaseOf = (endOn: string, today: string, ended: boolean): Phase =>
  ended ? "ended" : endOn && today > endOn ? "completed" : "growing";

/** Today in India, as "2026-12-22" (the site's farmers are there; the server runs in UTC) */
export const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
