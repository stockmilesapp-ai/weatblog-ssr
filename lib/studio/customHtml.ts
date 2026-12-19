// A Code post's source (the writer's whole HTML document) split into what we store and preview:
//   html:   <div data-post-root lang="…"><div data-post-body class="body classes">…clean body…</div></div>
//   styles: @theme and the post's own CSS, the input for the Tailwind compiler (tailwindEngine.ts)
//   script: the post's own inline <script>s, run by postRuntime.ts with window.weatPostRoot
// Ported from the old app (features/code-editor/customHtml.ts). Runs in the browser only.
// The card fields, tags and category helpers are in postFields.ts.
import { normalizeTags, toCategory } from "@/lib/studio/postFields";
import DOMPurify from "dompurify";

export type ParsedSource = {
  title: string | null;
  /** <meta name="description">: the post card's excerpt, when there is one */
  description: string | null;
  /** <meta name="keywords">: the post's tags when the writer gives none */
  keywords: string[];
  /** <meta name="category">: the post's category when the writer gives none */
  category: string | null;
  /** The clean body, inside the root and body wrappers */
  html: string;
  /** @theme and <style> CSS: the compiler's input */
  styles: string;
  /** The post's own inline <script>s, in order */
  script: string;
  /** HTML comments: notes for the writer, never part of the post */
  notes: string[];
  /** Things in the source that won't work in a post */
  warnings: string[];
};

export const BODY_ATTR = "data-post-body";
/** Stands in for <html>: lang, dir and class go here, so `html[lang="te"] .x` still matches */
export const ROOT_ATTR = "data-post-root";

const YOUTUBE_EMBED = /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{6,20}(\?[\w=&%.-]*)?$/;

/** A YouTube link (watch, youtu.be, embed, shorts) → its video id */
function youtubeId(url: string) {
  const match = url.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?(?:.*&)?v=|shorts\/)|youtu\.be\/)([\w-]{6,20})/,
  );
  return match?.[1] ?? null;
}

let purifier: ReturnType<typeof DOMPurify> | null = null;

/** Made on first use: DOMPurify needs the browser's window */
function purify() {
  if (purifier) return purifier;
  const p = DOMPurify(window);

  p.addHook("uponSanitizeAttribute", (_node, data) => {
    if (data.attrName === "style") data.attrValue = safeCss(data.attrValue);
  });

  p.addHook("afterSanitizeAttributes", (node) => {
    const el = node as Element;
    if (el.tagName === "IFRAME") {
      // YouTube only, as a no-cookie embed
      const id = youtubeId(el.getAttribute("src") ?? "");
      const src = id ? `https://www.youtube-nocookie.com/embed/${id}` : "";
      if (!YOUTUBE_EMBED.test(src)) {
        el.remove();
        return;
      }
      el.setAttribute("src", src);
      el.setAttribute("loading", "lazy");
      el.setAttribute("allowfullscreen", "");
      el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    }
    if (el.tagName === "IMG") {
      // A Firestore image (data-image-id) gets its src from us. Other images: https only
      if (el.getAttribute("data-image-id")) el.removeAttribute("src");
      else if (!/^(https:|data:image\/)/i.test(el.getAttribute("src") ?? "")) el.removeAttribute("src");
      el.setAttribute("loading", "lazy");
    }
    if (el.tagName === "BUTTON") {
      // Buttons can't do form things; the post's script handles clicks
      el.setAttribute("type", "button");
      for (const name of ["form", "formaction", "formmethod", "formtarget", "formenctype", "name", "value"]) {
        el.removeAttribute(name);
      }
      const lang = el.getAttribute("data-lang");
      if (lang && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(lang)) el.removeAttribute("data-lang");
    }
    if (el.tagName === "A" && /^https?:\/\//i.test(el.getAttribute("href") ?? "")) {
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer nofollow");
    }
  });

  purifier = p;
  return p;
}

/**
 * CSS made safe: no outside files (@import, url()), and no boxes floating over the page
 * (position: fixed), so a post can't look like a fake sign-in over the reader's page.
 */
export function safeCss(css: string) {
  return css
    .replace(/@import[^;]*;?/gi, "")
    .replace(/url\(\s*(['"]?)(?!data:image\/)[^)]*\)/gi, "none")
    .replace(/position\s*:\s*fixed/gi, "position:absolute")
    .replace(/expression\s*\(|behavior\s*:|-moz-binding/gi, "");
}

/**
 * :root and html → [data-post-root], body → [data-post-body]. One selector for one selector:
 * a list like ":root,:host" would turn `html[lang="te"] .en {display:none}` into a rule that hides
 * the whole page. The wrappers work the same in the preview iframe and in the reader's shadow root.
 */
export function scopeSelectors(css: string) {
  return css
    .replace(/:root\b/g, `[${ROOT_ATTR}]`)
    .replace(/(^|[\s,}>+~(])html(?=[\s,{.:#[>+~)])/g, `$1[${ROOT_ATTR}]`)
    .replace(/(^|[\s,}>+~(])body(?=[\s,{.:#[>+~)])/g, `$1[${BODY_ATTR}]`);
}

export function parseSource(source: string): ParsedSource {
  const doc = new DOMParser().parseFromString(source, "text/html");
  const notes: string[] = [];
  const warnings: string[] = [];

  // Comments are notes for the writer, not part of the post
  const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT);
  const comments: Comment[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode as Comment);
  for (const c of comments) {
    const text = c.data.trim();
    if (text && !text.startsWith("[if")) notes.push(text);
    c.remove();
  }

  const title = doc.title.trim() || doc.querySelector("h1")?.textContent?.trim() || null;
  const description =
    doc.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ||
    doc.querySelector('meta[property="og:description"]')?.getAttribute("content")?.trim() ||
    null;
  const keywords = normalizeTags(
    (doc.querySelector('meta[name="keywords"]')?.getAttribute("content") ?? "").split(","),
  );
  const category = toCategory(doc.querySelector('meta[name="category"]')?.getAttribute("content"));

  // <style> (plain CSS and type="text/tailwindcss" both) → compiler input
  const styleParts: string[] = [];
  for (const style of Array.from(doc.querySelectorAll("style"))) {
    styleParts.push(style.textContent ?? "");
    style.remove();
  }

  // <script>: tailwind.config → theme; the Tailwind CDN is dropped; the rest is the post's script
  const { script, external } = collectScripts(doc, (config) => {
    const { css, problem } = tailwindConfigToTheme(config);
    if (css) styleParts.unshift(css);
    if (problem) warnings.push(problem);
  });
  if (external) {
    warnings.push(`${external} external script(s) (<script src>) are not loaded. Put the code inside the post.`);
  }
  if (script && !script.includes("weatPostRoot")) {
    warnings.push(
      "The script doesn't use window.weatPostRoot, so it won't run. Start it with: " +
        "const root = window.weatPostRoot ?? document;",
    );
  }

  const links = doc.querySelectorAll('link[rel="stylesheet"]').length;
  if (links) warnings.push(`${links} external stylesheet(s) (like web fonts) are not loaded.`);

  const wrapper = doc.createElement("div");
  wrapper.setAttribute(BODY_ATTR, "");
  const bodyClass = doc.body.getAttribute("class");
  if (bodyClass) wrapper.setAttribute("class", bodyClass);
  const bodyStyle = doc.body.getAttribute("style");
  if (bodyStyle) wrapper.setAttribute("style", bodyStyle);
  wrapper.append(...Array.from(doc.body.childNodes));

  // <html lang="en" class="…"> → the root wrapper, for CSS that depends on lang
  const root = doc.createElement("div");
  root.setAttribute(ROOT_ATTR, "");
  for (const name of ["lang", "dir", "class", "style"]) {
    const value = doc.documentElement.getAttribute(name);
    if (value) root.setAttribute(name, value);
  }
  root.append(wrapper);

  return {
    title,
    description,
    keywords,
    category,
    html: sanitizeCustomBody(root.outerHTML),
    styles: scopeSelectors(safeCss(styleParts.join("\n"))),
    script,
    notes,
    warnings,
  };
}

/** Tailwind Play CDN (v3) and @tailwindcss/browser (v4): not needed, we compile the CSS ourselves */
const TAILWIND_CDN = /cdn\.tailwindcss\.com|@tailwindcss\/browser/;

/** Takes the <script>s out of the document. tailwind.config goes to onConfig; src scripts never run. */
function collectScripts(doc: Document, onConfig?: (text: string) => void) {
  const parts: string[] = [];
  let external = 0;
  for (const el of Array.from(doc.querySelectorAll("script"))) {
    const text = el.textContent ?? "";
    const src = el.getAttribute("src");
    if (src) {
      if (!TAILWIND_CDN.test(src)) external++;
    } else if (/tailwind\.config\s*=/.test(text)) {
      onConfig?.(text);
    } else if (text.trim()) {
      parts.push(text);
    }
    el.remove();
  }
  return { script: parts.join("\n;\n"), external };
}

/**
 * Keeps classes, inline styles, SVG and inputs; drops <script>, on* attributes, forms and outside
 * iframes. The reader page cleans it again on the server, since what's in Firestore may have changed.
 */
export function sanitizeCustomBody(html: string) {
  return purify().sanitize(html, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["target", "allowfullscreen", "loading", BODY_ATTR, ROOT_ATTR],
    FORBID_TAGS: [
      "script", "style", "link", "meta", "base", "form", "object", "embed",
      "frame", "frameset", "noscript", "template",
    ],
  });
}

/** A last safety pass on the compiled CSS (Tailwind's `fixed` class becomes absolute too) */
export function finalCss(css: string) {
  return safeCss(css);
}

// ---------- tailwind.config (Play CDN) → @theme ----------

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/**
 * Reads `tailwind.config = { theme: { extend: { colors, fontFamily } } }` without running it:
 * the object literal becomes JSON (quoted keys, " for ', no trailing commas). A warning if it can't.
 */
export function tailwindConfigToTheme(script: string): { css: string; problem?: string } {
  const start = script.indexOf("{", script.search(/tailwind\.config\s*=/));
  let depth = 0;
  let end = -1;
  for (let i = start; i >= 0 && i < script.length; i++) {
    if (script[i] === "{") depth++;
    else if (script[i] === "}" && --depth === 0) {
      end = i;
      break;
    }
  }
  if (start < 0 || end < 0) return { css: "", problem: "Couldn't read tailwind.config." };

  const json = script
    .slice(start, end + 1)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'])\/\/.*$/gm, "$1")
    .replace(/'((?:[^'\\]|\\.)*)'/g, (_m, inner: string) => JSON.stringify(inner.replace(/\\'/g, "'")))
    .replace(/([{,]\s*)([A-Za-z_$][\w$-]*)\s*:/g, '$1"$2":')
    .replace(/,\s*([}\]])/g, "$1");

  let config: { theme?: Record<string, Json> & { extend?: Record<string, Json> } };
  try {
    config = JSON.parse(json);
  } catch {
    return {
      css: "",
      problem:
        'tailwind.config uses JavaScript we can\'t read. Move custom colors into <style type="text/tailwindcss">@theme { … }</style>.',
    };
  }

  const theme = { ...(config.theme ?? {}), ...(config.theme?.extend ?? {}) };
  const lines: string[] = [];
  const add = (prefix: string, value: Json, path: string[] = []) => {
    if (typeof value === "string" || typeof value === "number") {
      const name = path.filter((p) => p !== "DEFAULT").join("-");
      lines.push(`  --${prefix}${name ? `-${name}` : ""}: ${value};`);
    } else if (Array.isArray(value)) {
      lines.push(`  --${prefix}-${path.join("-")}: ${value.map(String).join(", ")};`);
    } else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) add(prefix, v, [...path, k]);
    }
  };

  const map: Record<string, string> = {
    colors: "color",
    fontFamily: "font",
    borderRadius: "radius",
    boxShadow: "shadow",
    fontSize: "text",
    spacing: "spacing",
  };
  const skipped: string[] = [];
  for (const [key, value] of Object.entries(theme)) {
    if (key === "extend") continue;
    if (map[key]) add(map[key], value);
    else skipped.push(key);
  }

  return {
    css: lines.length ? `@theme {\n${lines.join("\n")}\n}` : "",
    problem: skipped.length
      ? `tailwind.config: ${skipped.join(", ")} not supported (only colors, fonts, radius, shadows, font sizes, spacing).`
      : undefined,
  };
}
