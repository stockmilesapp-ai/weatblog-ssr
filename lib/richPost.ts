import "server-only";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";

const YOUTUBE_EMBED = /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{6,20}(\?[\w=&%.-]*)?$/;
const LONG_POST_WORDS = 800;

const { window } = new JSDOM("");
const purify = DOMPurify(window);

purify.addHook("afterSanitizeAttributes", (el) => {
  switch (el.tagName) {
    case "IFRAME":
      if (!YOUTUBE_EMBED.test(el.getAttribute("src") ?? "")) return el.remove();
      el.setAttribute("loading", "lazy");
      el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      el.setAttribute("allow", "encrypted-media; picture-in-picture; fullscreen");
      if (!el.getAttribute("title")) el.setAttribute("title", "YouTube video");
      break;
    case "IMG": {
      const id = el.getAttribute("data-image-id");
      if (!id) return el.remove();
      el.setAttribute("src", `/img/${encodeURIComponent(id)}`);
      el.setAttribute("loading", "lazy");
      el.setAttribute("decoding", "async");
      if (!el.hasAttribute("alt")) el.setAttribute("alt", "");
      break;
    }
    case "A":
      if (/^https?:\/\//i.test(el.getAttribute("href") ?? "")) {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer nofollow");
      }
      break;
    case "CODE":
      if (!/^language-[\w+#-]+$/.test(el.getAttribute("class") ?? "")) el.removeAttribute("class");
      break;
    default:
      el.removeAttribute("class");
  }
});

/** Telugu text gets lang="te": looser lines, and the right voice in screen readers. */
export function isTelugu(text: string) {
  const telugu = text.match(/[\u0C00-\u0C7F]/g)?.length ?? 0;
  const latin = text.match(/[a-z]/gi)?.length ?? 0;
  return telugu > latin;
}

/** One part, or two for a long post: an ad can sit between them without splitting a block. */
export function prepareRichPost(html: string, wordCount: number): string[] {
  const body = window.document.createElement("div");
  body.innerHTML = purify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "h2", "h3", "strong", "em", "u", "s", "code", "pre", "a",
      "ul", "ol", "li", "blockquote", "hr",
      "table", "colgroup", "col", "thead", "tbody", "tr", "th", "td",
      "figure", "figcaption", "img", "div", "iframe",
    ],
    ALLOWED_ATTR: [
      "href", "alt", "width", "height", "start", "colspan", "rowspan", "class",
      "src", "allowfullscreen", "title",
      "data-image-id", "data-callout", "data-youtube-video", "data-type",
    ],
  });

  for (const table of Array.from(body.querySelectorAll("table"))) {
    const scroller = window.document.createElement("div");
    scroller.className = "table-scroll";
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", "Table");
    table.replaceWith(scroller);
    scroller.append(table);
  }
  for (const pre of Array.from(body.querySelectorAll("pre"))) pre.tabIndex = 0;
  for (const el of Array.from(body.querySelectorAll("p, h2, h3, li, th, td, figcaption"))) {
    if (isTelugu(el.textContent ?? "")) el.setAttribute("lang", "te");
  }

  const blocks = Array.from(body.children);
  const join = (part: Element[]) => part.map((el) => el.outerHTML).join("");
  if (wordCount <= LONG_POST_WORDS || blocks.length < 6) return [join(blocks)];

  const total = body.textContent?.length ?? 0;
  let seen = 0;
  let split = blocks.findIndex((el) => (seen += el.textContent?.length ?? 0) >= total / 2) + 1;
  while (split > 1 && /^H[23]$/.test(blocks[split - 1].tagName)) split--;
  return [join(blocks.slice(0, split)), join(blocks.slice(split))].filter(Boolean);
}
