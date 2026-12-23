// Addresses of the We Farm At pages. A plain module, so server pages and browser components can
// both use them (a value exported from a "use client" file can't be called on the server).
export const WE_FARM_AT_PATH = "/we-farm-at";
export const NEW_JOURNAL_PATH = `${WE_FARM_AT_PATH}/new`;
export const journalPath = (id: string) => `${WE_FARM_AT_PATH}/${id}`;

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const SHORT_DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day);

/** "2026-06-15" → "15 Jun 2026", read as a calendar day (no time zone shift) */
export const formatDay = (day: string) => (isDay(day) ? DAY.format(new Date(`${day}T00:00:00Z`)) : "");

/** "2026-06-15" → "15 Jun", for tight rows */
export const shortDay = (day: string) => (isDay(day) ? SHORT_DAY.format(new Date(`${day}T00:00:00Z`)) : "");

/** 6 → "6 acres", 2.5 → "2.5 acres", 1 → "1 acre" */
export const acresLabel = (acres: number) => `${acres.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${acres === 1 ? "acre" : "acres"}`;
