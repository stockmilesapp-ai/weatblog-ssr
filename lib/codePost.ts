import "server-only";
import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";

const YOUTUBE_ID =
  /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?(?:.*&)?v=|shorts\/)|youtu\.be\/)([\w-]{6,20})/;
const PROPERTY_RULE = /@property\s+--[\w-]+\s*\{[^}]*\}/g;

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

export type CodePostContent = {
  /** Declarative shadow DOM: the browser renders it before any JavaScript runs. */
  markup: string;
  /** @property does nothing inside a shadow root, so these rules go in the page. */
  propertyCss: string;
  script: string;
};

// The text defaults the old app gave every code post, so our own type never leaks in.
const HOST_CSS =
  ":host{display:block;color:#1c1917;font:400 16px/1.5 ui-sans-serif,system-ui,sans-serif;letter-spacing:normal;text-align:start}";

export function prepareCodePost(html: string, css: string, source: string): CodePostContent {
  const safe = safeCss(css);
  const body = purify.sanitize(html, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["target", "allowfullscreen", "loading", "data-post-body", "data-post-root"],
    FORBID_TAGS: [
      "script", "style", "link", "meta", "base", "form", "object", "embed",
      "frame", "frameset", "noscript", "template",
    ],
  });
  return {
    markup: `<template shadowrootmode="open"><style>${HOST_CSS}${safe.replace(PROPERTY_RULE, "")}</style>${body}</template>`,
    propertyCss: (safe.match(PROPERTY_RULE) ?? []).join("\n"),
    script: postScript(source),
  };
}
