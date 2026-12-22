import "server-only";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { shadowMarkup } from "@/lib/codePostShell";
import { readerCopySlot, readerHtml } from "@/lib/readerCopy";
import { BLOCK_TAG, blockSlot, TYPE_LABELS, type PublicBlock } from "@/lib/blocks";

const YOUTUBE_ID =
  /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?(?:.*&)?v=|shorts\/)|youtu\.be\/)([\w-]{6,20})/;

const purify = DOMPurify(new JSDOM("").window);

/** No outside files, and nothing that can float over the page as a fake overlay. */
function safeCss(css: string) {
  return css
    .replace(/@import[^;]*;?/gi, "")
    .replace(/url\(\s*(['"]?)(?!data:image\/)[^)]*\)/gi, "none")
    .replace(/position\s*:\s*fixed/gi, "position:absolute")
    .replace(/expression\s*\(|behavior\s*:|-moz-binding/gi, "")
    // Served as raw HTML text: "</style" must not be able to close the tag.
    .replace(/<\//g, "<\\/");
}

purify.addHook("uponSanitizeAttribute", (_node, data) => {
  if (data.attrName === "style") data.attrValue = safeCss(data.attrValue);
});

purify.addHook("afterSanitizeAttributes", (el) => {
  if (el.tagName === "IFRAME") {
    const id = el.getAttribute("src")?.match(YOUTUBE_ID)?.[1];
    if (!id) return el.remove();
    el.setAttribute("src", `https://www.youtube-nocookie.com/embed/${id}`);
    el.setAttribute("loading", "lazy");
    el.setAttribute("allowfullscreen", "");
    el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  }
  if (el.tagName === "IMG") {
    const id = el.getAttribute("data-image-id");
    if (id) el.setAttribute("src", `/img/${encodeURIComponent(id)}`);
    else if (!/^(https:|data:image\/)/i.test(el.getAttribute("src") ?? "")) el.removeAttribute("src");
    el.setAttribute("loading", "lazy");
  }
  if (el.tagName === "BUTTON") {
    el.setAttribute("type", "button");
    for (const name of ["form", "formaction", "formmethod", "formtarget", "formenctype", "name", "value"]) {
      el.removeAttribute(name);
    }
    // Old language switch (data-lang buttons): language codes only, as in the old app
    const lang = el.getAttribute("data-lang");
    if (lang && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(lang)) el.removeAttribute("data-lang");
  }
  if (el.tagName === "A" && /^https?:\/\//i.test(el.getAttribute("href") ?? "")) {
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noopener noreferrer nofollow");
  }
});

/** The post's own inline scripts. Scripts that ignore weatPostRoot never run, as in the old app. */
function postScript(source: string) {
  if (!source.includes("weatPostRoot")) return "";
  const { document } = new JSDOM(source).window;
  const script = Array.from(document.querySelectorAll("script"))
    .filter((el) => !el.getAttribute("src") && !/tailwind\.config\s*=/.test(el.textContent ?? ""))
    .map((el) => el.textContent ?? "")
    .join("\n;\n");
  return script.includes("weatPostRoot") ? script : "";
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Inline styles: the post's own CSS doesn't know these classes. The card that replaces this
// in the browser (components/blocks/BlockCard) has the same size and spacing.
const CARD =
  "display:block;margin:1.5rem auto;max-width:42rem;padding:1.25rem;border:1px solid var(--wb-line);border-radius:12px;background:var(--wb-page);color:var(--wb-ink);text-align:left;font:400 16px/1.5 ui-sans-serif,system-ui,sans-serif";
const OPTION =
  "display:block;margin:.5rem 0 0;padding:.625rem .875rem;border:1px solid var(--wb-control);border-radius:999px;background:var(--wb-surface);font-size:15px";

/**
 * Each block tag becomes a slot for the reader's card. What's inside the slot shows until the
 * card arrives (and to search engines): the question and its options. A tag for a block that
 * is missing or not readable (deleted, another post's, "new") disappears.
 */
function blockSlots(body: string, blocks: ReadonlyMap<string, PublicBlock>) {
  return body.replace(BLOCK_TAG, (_tag, id: string) => {
    const block = blocks.get(id);
    if (!block) return "";
    const answers =
      block.type === "question"
        ? `<span style="${OPTION};border-radius:8px;min-height:4.5rem;color:var(--wb-muted)">Write your answer</span>`
        : block.options.map((o) => `<span style="${OPTION}">${escapeHtml(o)}</span>`).join("");
    return `<slot name="${blockSlot(id)}"><span style="${CARD}"><span style="display:block;margin:0 0 .25rem;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--wb-muted)">${TYPE_LABELS[block.type]}</span><span style="display:block;font-size:18px;font-weight:600">${escapeHtml(block.question)}</span>${answers}</span></slot>`;
  });
}

export type CodePostContent = {
  /**
   * The plain copy for text tools, followed by declarative shadow DOM for browsers.
   */
  markup: string;
  /** @property does nothing inside a shadow root, so these rules go in the page. */
  propertyCss: string;
  script: string;
  /** The plain copy alone (lib/readerCopy), for the markdown version; "" when there is none */
  readerHtml: string;
};

export function prepareCodePost(
  html: string,
  css: string,
  source: string,
  blocks: ReadonlyMap<string, PublicBlock> = new Map(),
  /** The text the post's own script builds, saved by the studio; cleaned again here */
  snapshot = "",
): CodePostContent {
  const safe = safeCss(css);
  const body = purify.sanitize(html, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["target", "allowfullscreen", "loading", "data-post-body", "data-post-root"],
    FORBID_TAGS: [
      "script", "style", "link", "meta", "base", "form", "object", "embed",
      "frame", "frameset", "noscript", "template",
    ],
  });
  const shadow = shadowMarkup(blockSlots(body, blocks), safe);
  const questions = new Map([...blocks].map(([id, block]) => [id, block.question]));
  const reader = readerHtml(snapshot, questions) || readerHtml(body, questions);
  return {
    ...shadow,
    // Put the words before potentially large styles and templates for bounded fetch readers.
    markup: readerCopySlot(reader) + shadow.markup,
    script: postScript(source),
    readerHtml: reader,
  };
}
