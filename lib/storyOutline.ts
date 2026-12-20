import "server-only";
import { JSDOM } from "jsdom";

/**
 * What's inside a story, for the home page's feature card: its section headings, or, when it has
 * fewer than three, the start of its text. Only what the page shows a reader first: anything
 * hidden by default (the other language of a bilingual post, a collapsed panel) is left out.
 */
export type StoryOutline = { headings: string[] } | { opening: string };

const MAX_HEADINGS = 5;
const OPENING_CHARS = 420;

const isHidden = (el: Element) =>
  el.hasAttribute("hidden") ||
  el.getAttribute("aria-hidden") === "true" ||
  el.classList.contains("hidden") ||
  el.classList.contains("sr-only") ||
  /display\s*:\s*none/i.test(el.getAttribute("style") ?? "");

/** The visible text of an element, with spaces tidied */
function visibleText(el: Element) {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("*").forEach((child) => {
    if (isHidden(child)) child.remove();
  });
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
}

export function outlineOf(html: string): StoryOutline | null {
  if (!html) return null;
  const { document } = new JSDOM(`<body>${html}</body>`).window;
  // Scripts, styles and anything hidden say nothing about the story
  document.querySelectorAll("script, style, template, noscript, nav, footer").forEach((el) => el.remove());
  document.querySelectorAll("*").forEach((el) => {
    if (el.isConnected && isHidden(el)) el.remove();
  });

  // Main sections first; a story with few of them may use the next level down
  for (const level of ["h2", "h3"]) {
    const headings = [...document.querySelectorAll(level)].map(visibleText).filter((t) => t.length > 1);
    if (headings.length >= 3) return { headings: headings.slice(0, MAX_HEADINGS) };
  }

  const opening = [...document.querySelectorAll("p")].map(visibleText).filter(Boolean).join(" ");
  if (opening.length < 40) return null;
  return { opening: opening.length > OPENING_CHARS ? `${opening.slice(0, OPENING_CHARS).replace(/\s+\S*$/, "")}…` : opening };
}
