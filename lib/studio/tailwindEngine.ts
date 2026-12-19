// Tailwind v4's compiler in the browser: the CSS for the preview (and, from S4, for saving) and the
// class suggestions in the editor all come from this one engine. Ported from the old app
// (features/code-editor/tailwindEngine.ts). Loaded only by the studio's edit page, never by readers.
import { compile, __unstable__loadDesignSystem } from "tailwindcss";
// Strings, through the ?raw rule in next.config.ts. By file path: Turbopack looks for
// "index.css?raw", query included, in the package's exports map, and finds nothing there.
import indexCss from "../../node_modules/tailwindcss/index.css?raw";
import themeCss from "../../node_modules/tailwindcss/theme.css?raw";
import preflightCss from "../../node_modules/tailwindcss/preflight.css?raw";
import utilitiesCss from "../../node_modules/tailwindcss/utilities.css?raw";

const stylesheets: Record<string, string> = {
  tailwindcss: indexCss,
  "tailwindcss/theme": themeCss,
  "tailwindcss/theme.css": themeCss,
  "tailwindcss/preflight": preflightCss,
  "tailwindcss/preflight.css": preflightCss,
  "tailwindcss/utilities": utilitiesCss,
  "tailwindcss/utilities.css": utilitiesCss,
  "./theme.css": themeCss,
  "./preflight.css": preflightCss,
  "./utilities.css": utilitiesCss,
};

const options = {
  base: "/",
  async loadStylesheet(id: string, base: string) {
    const content = stylesheets[id];
    if (content == null) throw new Error(`Can't import "${id}" in a post.`);
    return { path: id, base, content };
  },
  async loadModule(): Promise<never> {
    throw new Error("Plugins and JS configs are not supported in posts.");
  },
};

/** A post's CSS: Tailwind, then the post's @theme and its own CSS */
export function inputCss(themeAndCustomCss: string) {
  return `@import "tailwindcss";\n${themeAndCustomCss}`;
}

type Compiler = Awaited<ReturnType<typeof compile>>;
const compilers = new Map<string, Promise<Compiler>>();

function compilerFor(css: string) {
  let c = compilers.get(css);
  if (!c) {
    c = compile(inputCss(css), options);
    c.catch(() => compilers.delete(css));
    // Old themes shouldn't pile up in memory
    if (compilers.size > 5) compilers.delete(compilers.keys().next().value!);
    compilers.set(css, c);
  }
  return c;
}

/** Tailwind candidates from the HTML's class values, read with the DOM so &amp; and the like decode */
export function extractCandidates(html: string) {
  const out = new Set<string>();
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const el of Array.from(doc.querySelectorAll("[class]"))) {
    for (const token of (el.getAttribute("class") ?? "").split(/\s+/)) {
      if (token) out.add(token);
    }
  }
  return [...out];
}

/**
 * Classes named in the post's script (classList.add("hidden"), `${done ? 'bg-green-600' : 'bg-red-700'}`):
 * split at quotes, spaces and ${ }, and every piece is a candidate. Tailwind ignores what it doesn't know.
 */
export function extractScriptCandidates(script: string) {
  return script.split(/[\s"'`{}<>;,=()]+|\$\{/).filter((t) => t && /^[!-]?[a-z@[]/.test(t) && t.length < 120);
}

/** Only the CSS this post needs: the classes it uses, preflight and the theme variables */
export async function buildCss(themeAndCustomCss: string, html: string, script = "") {
  const compiler = await compilerFor(themeAndCustomCss);
  const candidates = new Set([...extractCandidates(html), ...extractScriptCandidates(script)]);
  return compiler.build([...candidates]);
}

// ---------- class suggestions ----------

type DesignSystem = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>;
const systems = new Map<string, Promise<DesignSystem>>();

export function designSystemFor(themeAndCustomCss: string) {
  let s = systems.get(themeAndCustomCss);
  if (!s) {
    s = __unstable__loadDesignSystem(inputCss(themeAndCustomCss), options);
    s.catch(() => systems.delete(themeAndCustomCss));
    if (systems.size > 3) systems.delete(systems.keys().next().value!);
    systems.set(themeAndCustomCss, s);
  }
  return s;
}
