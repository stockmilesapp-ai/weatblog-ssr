import "server-only";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { BLOCK_TAG } from "@/lib/blocks";

/**
 * A plain copy of a code post, for AI agents and other tools that read a page as text.
 *
 * The post itself sits in a declarative shadow root (<template shadowrootmode>), and those tools
 * throw away everything inside a <template>, so they found only the title. This copy goes in the
 * shadow host's light DOM with a slot name the post doesn't have, so browsers never draw it,
 * screen readers never read it twice and find-in-page skips it; text tools read it as the story.
 * It holds the same words a reader can see (both languages of a bilingual post), nothing extra.
 * For a post whose own script builds its content, it is made from the snapshot the studio saved
 * (components/studio/editor/captureSnapshot), which this cleans like any other post HTML.
 */

const { window } = new JSDOM("");
const purify = DOMPurify(window);

// What a reader of the text needs: structure, words and links. No classes, styles or scripts.
const TAGS = [
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "ul", "ol", "li", "dl", "dt", "dd",
  "blockquote", "pre", "code", "kbd", "em", "strong", "b", "i", "u", "s", "mark", "small", "sub",
  "sup", "a", "span", "div", "section", "article", "aside", "header", "footer", "figure",
  "figcaption", "details", "summary", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "caption", "img", "time", "abbr", "q", "cite",
];
const ATTRS = ["href", "lang", "alt", "colspan", "rowspan", "datetime", "title"];

/** The slot name the copy hangs from: no post has a <slot> with it, so it is never shown. */
export const READER_COPY_SLOT = "weatblog-reader-copy";

/** The clean copy in its slot, for the page; "" when there is none */
export const readerCopySlot = (html: string) =>
  html ? `<div slot="${READER_COPY_SLOT}" data-reader-copy="">${html}</div>` : "";

/**
 * `body` is the post HTML already cleaned by lib/codePost (before block cards are added), or the
 * studio's snapshot. Block tags become their question in words. Returns "" when it has no text.
 * The markdown version of a post (app/api/md) is made from this too.
 */
export function readerHtml(body: string, questions: ReadonlyMap<string, string> = new Map()) {
  const withQuestions = body.replace(BLOCK_TAG, (_tag, id: string) => {
    const question = questions.get(id);
    return question ? `<p>Question: ${escapeHtml(question)}</p>` : "";
  });
  const { document } = new JSDOM(`<body>${withQuestions}</body>`).window;
  // Controls and media say nothing as text; a video becomes a link to it
  document.querySelectorAll("button, input, select, textarea, svg, canvas, audio, video").forEach((el) => el.remove());
  document.querySelectorAll("iframe").forEach((frame) => {
    const src = frame.getAttribute("src") ?? "";
    const id = src.match(/\/embed\/([\w-]+)/)?.[1];
    if (!id) return frame.remove();
    const link = document.createElement("a");
    link.href = `https://www.youtube.com/watch?v=${id}`;
    link.textContent = `Video: ${frame.getAttribute("title") || "YouTube"}`;
    const p = document.createElement("p");
    p.append(link);
    frame.replaceWith(p);
  });
  // Two languages side by side ("Title" + "శీర్షిక") would run together as one word
  document.querySelectorAll("[lang]").forEach((el) => {
    if (el.previousSibling && el.parentElement && isInline(el)) el.before(" / ");
  });
  // Removing CSS also removes the gaps between chips, e.g. pronunciation steps
  // and word meanings. Keep inline prose and code untouched.
  for (const group of document.querySelectorAll("div")) {
    const items = [...group.children];
    if (items.length < 2 || !items.every((item) => item.tagName === "SPAN")) continue;
    if ([...group.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim())) continue;
    const numbered = items.every((item, i) =>
      item.firstChild?.nodeName === "SPAN" && item.firstChild.textContent === String(i + 1),
    );
    for (const [i, item] of items.entries()) {
      if (i) item.before(" · ");
      if (numbered) item.firstChild!.after(". ");
    }
  }
  // Pictures keep their description only; the copy loads nothing
  document.querySelectorAll("img").forEach((img) => {
    if (!img.getAttribute("alt")?.trim()) img.remove();
    else img.removeAttribute("src");
  });

  const html = purify.sanitize(document.body.innerHTML, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTRS });
  return plainText(html) ? html : "";
}

/** Inline elements only: block elements are already on lines of their own */
function isInline(el: Element) {
  return ["SPAN", "EM", "STRONG", "B", "I", "SMALL", "MARK", "A", "Q", "CITE", "ABBR", "TIME"].includes(el.tagName);
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const plainText = (html: string) => html.replace(/<[^>]+>/g, "").trim();
