// Visit counting, shared by the reader's page, the /api/hit route and the studio.
// Only daily totals are kept (docs/traffic-design.md): no IP, no cookie, no visitor id.

/** What the page sends to /api/hit. Small on purpose: the route refuses bodies over 2 KB. */
export type Hit = {
  kind: "view" | "read";
  /** The post, on a post page */
  postId?: string;
  /** This device's first page today (views only) */
  firstToday?: boolean;
  /** This device has never been here before (views only) */
  firstEver?: boolean;
  /** This device's first open of this post today (views only) */
  firstPostToday?: boolean;
  /** The first page of a visit: only then are source and campaign counted (views only) */
  landing?: boolean;
  /** Where the visit came from: the referrer's host name only, never the full address */
  referrer?: string;
  utmSource?: string;
  utmCampaign?: string;
};

export const HIT_PATH = "/api/hit";
export const MAX_HIT_BYTES = 2048;

/** Post ids are Firestore auto ids (same rule as isPostId in the studio) */
export const isPostId = (id: unknown): id is string => typeof id === "string" && /^[A-Za-z0-9]{20}$/.test(id);

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });

/** "2026-12-20": the India day, like every other date on the site */
export const indiaDay = (at = new Date()) => DAY.format(at);

/** The India day `days` before `day` */
export function dayBefore(day: string, days: number) {
  const at = new Date(`${day}T12:00:00+05:30`);
  at.setUTCDate(at.getUTCDate() - days);
  return indiaDay(at);
}

export const SOURCES = ["instagram", "youtube", "google", "facebook", "x", "linkedin", "whatsapp", "other", "direct"] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABELS: Record<Source, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  google: "Google",
  facebook: "Facebook",
  x: "X",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  other: "Other sites",
  direct: "Direct or untagged apps",
};

const BY_HOST: [RegExp, Source][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
];

/**
 * A tagged link wins (utm_source=instagram), then the referrer's host. No referrer, or our own
 * site, is "direct": WhatsApp and most apps send none, which is why tagged links matter.
 */
export function sourceOf(utmSource: unknown, referrer: unknown, ownHost: string): Source {
  if (typeof utmSource === "string" && utmSource) {
    const tag = utmSource.toLowerCase().trim();
    if ((SOURCES as readonly string[]).includes(tag)) return tag as Source;
    if (tag === "ig") return "instagram";
    if (tag === "yt") return "youtube";
    if (tag === "fb") return "facebook";
    if (tag === "twitter") return "x";
    if (tag === "wa") return "whatsapp";
    return "other";
  }
  if (typeof referrer !== "string" || !referrer) return "direct";
  const host = referrer.toLowerCase().replace(/^www\./, "");
  if (host === ownHost.toLowerCase().replace(/^www\./, "")) return "direct";
  for (const [pattern, source] of BY_HOST) if (pattern.test(host)) return source;
  return "other";
}

/** A host name as the page may send it: letters, digits, dots and dashes, at most 100 */
export const cleanHost = (value: unknown) =>
  typeof value === "string" && /^[a-z0-9.-]{1,100}$/i.test(value) ? value.toLowerCase() : undefined;

/** Campaign names: lowercase a-z, 0-9, - and _, at most 40. Spaces become dashes. */
export function cleanCampaign(value: unknown) {
  if (typeof value !== "string") return null;
  const clean = value.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  return clean || null;
}

/** Map keys made of free text (cities, browsers): letters, digits, spaces, . ' - only */
export function cleanLabel(value: unknown, max = 40) {
  if (typeof value !== "string") return null;
  const clean = value.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
  return clean || null;
}

/** "IN", "US": two capital letters, else null */
export const cleanCountry = (value: unknown) =>
  typeof value === "string" && /^[A-Z]{2}$/.test(value) ? value : null;

/** The region part of ISO 3166-2, up to three letters or digits */
export const cleanRegion = (value: unknown) =>
  typeof value === "string" && /^[A-Z0-9]{1,3}$/.test(value) ? value : null;

/** One day's (or all time's) totals, as the studio reads them */
export type TrafficTotals = {
  views: number;
  visitors: number;
  newVisitors: number;
  reads: number;
  countries: Record<string, number>;
  regions: Record<string, number>;
  cities: Record<string, number>;
  sources: Record<string, number>;
  sourceReads: Record<string, number>;
  campaigns: Record<string, number>;
  campaignReads: Record<string, number>;
  devices: Record<string, number>;
  browsers: Record<string, number>;
  postViews: Record<string, number>;
  postVisitors: Record<string, number>;
  postReads: Record<string, number>;
};

export const NUMBER_FIELDS = ["views", "visitors", "newVisitors", "reads"] as const;
export const MAP_FIELDS = [
  "countries",
  "regions",
  "cities",
  "sources",
  "sourceReads",
  "campaigns",
  "campaignReads",
  "devices",
  "browsers",
  "postViews",
  "postVisitors",
  "postReads",
] as const;

const asCounts = (value: unknown): Record<string, number> => {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === "number"),
  );
};

/** Whatever is stored, as totals with every field present */
export function toTotals(data: Record<string, unknown> | undefined): TrafficTotals {
  const out = {} as TrafficTotals;
  for (const f of NUMBER_FIELDS) out[f] = typeof data?.[f] === "number" ? (data[f] as number) : 0;
  for (const f of MAP_FIELDS) out[f] = asCounts(data?.[f]);
  return out;
}

export const emptyTotals = () => toTotals(undefined);

/** Adds b into a (for summing a range of days) */
export function addTotals(a: TrafficTotals, b: TrafficTotals) {
  for (const f of NUMBER_FIELDS) a[f] += b[f];
  for (const f of MAP_FIELDS) for (const [k, n] of Object.entries(b[f])) a[f][k] = (a[f][k] ?? 0) + n;
  return a;
}

/** localStorage key set by the studio: this browser belongs to a writer, so its visits don't count */
export const NO_COUNT_KEY = "weatblog-no-count";
