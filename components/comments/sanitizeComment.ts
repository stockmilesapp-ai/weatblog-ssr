// Comment HTML is cleaned before saving and again before showing (same as the old app).
// Allowed: p, br, strong, em, ul, ol, li, a (https, up to 3), span data-color (6 colours).
import DOMPurify from "dompurify";

export const COMMENT_COLORS = ["red", "saffron", "green", "blue", "purple", "soil"] as const;
export type CommentColor = (typeof COMMENT_COLORS)[number];
export const MAX_COMMENT_LINKS = 3;

const purify = DOMPurify(window);
let links = 0;

purify.addHook("afterSanitizeAttributes", (node) => {
  const el = node as Element;
  if (el.tagName === "A") {
    const href = el.getAttribute("href") ?? "";
    if (!/^https:\/\/[^\s]+$/i.test(href) || ++links > MAX_COMMENT_LINKS) {
      // Keep the text, drop the link
      el.replaceWith(...Array.from(el.childNodes));
      return;
    }
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "nofollow ugc noopener noreferrer");
  }
  if (el.tagName === "SPAN") {
    const color = el.getAttribute("data-color");
    if (!color || !(COMMENT_COLORS as readonly string[]).includes(color)) el.removeAttribute("data-color");
  }
});

export function sanitizeComment(html: string) {
  links = 0;
  return purify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "strong", "em", "ul", "ol", "li", "a", "span"],
    ALLOWED_ATTR: ["href", "data-color", "target", "rel"],
    ALLOW_DATA_ATTR: false,
  });
}

/** Only spaces or empty paragraphs */
export function isEmptyComment(html: string) {
  const text = new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
  return !text.trim();
}
