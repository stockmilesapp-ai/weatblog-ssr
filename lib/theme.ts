export type Theme = "day" | "night";
export type Preference = Theme | "system";

export const THEME_KEY = "weatblog-appearance";
export const DARK_QUERY = "(prefers-color-scheme: dark)";
export const PAGE_COLOURS = { day: "#faf6ef", night: "#151b18" };

// Synchronous, static and independent of the route. Resolve local preferences before
// the first paint without reading cookies or making cacheable pages user-specific.
export const themeInit = `(() => {
  const html = document.documentElement;
  let choice;
  try { choice = localStorage.getItem("${THEME_KEY}"); } catch {}
  const manual = choice === "day" || choice === "night";
  html.dataset.preference = manual ? choice : "system";
  html.dataset.theme = manual ? choice : matchMedia("${DARK_QUERY}").matches ? "night" : "day";
})()`;
