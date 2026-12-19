// Browser-only helpers for a code post's shadow root, ported from the old app
// (postScript.ts, langSwitch.ts, postAnchors.ts in ../weatblog/src/features/posts).

type PostWindow = Window & { weatPostRoot?: ShadowRoot };

/**
 * Runs the post's own script once, with window.weatPostRoot set to its shadow root.
 * The post rule: `const root = window.weatPostRoot ?? document;` on the first line, listeners on the post only.
 * Scripts that don't use weatPostRoot are dropped on the server, as in the old app.
 */
export function runPostScript(script: string, root: ShadowRoot) {
  if (!script.includes("weatPostRoot")) return;
  const w = window as PostWindow;
  const el = document.createElement("script");
  // Inside a function: no global name clashes, and one failing post can't break the page
  el.textContent = `(function () {\ntry {\n${script}\n} catch (error) { console.error("[post script]", error); }\n})();`;
  w.weatPostRoot = root;
  try {
    document.head.append(el); // an inline script runs synchronously
  } finally {
    el.remove();
    delete w.weatPostRoot;
  }
}

// ---------- old language switch (posts without their own script) ----------

const LANG_KEY = "weatblog-post-lang";

function storedLang() {
  try {
    return localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

/** <button data-lang="en|te"> switches lang on [data-post-root]; the post's CSS does the rest. */
export function wireLangSwitch(root: ShadowRoot): () => void {
  const postRoot = root.querySelector<HTMLElement>("[data-post-root]");
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("button[data-lang]"));
  if (!postRoot || !buttons.length) return () => {};

  const langs = new Set(buttons.map((b) => b.dataset.lang!));
  const apply = (lang: string) => {
    postRoot.setAttribute("lang", lang);
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  };

  // ?lang= link > reader's last choice > writer's own lang > first button
  const fromUrl = new URLSearchParams(location.search).get("lang");
  const initial = [fromUrl, storedLang(), postRoot.getAttribute("lang")].find(
    (l): l is string => !!l && langs.has(l),
  );
  apply(initial ?? buttons[0].dataset.lang!);

  const onClick = (event: Event) => {
    const lang = (event.target as Element | null)?.closest?.("button[data-lang]")?.getAttribute("data-lang");
    if (!lang || !langs.has(lang)) return;
    apply(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // private mode: can't remember, that's fine
    }
  };
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
}

// ---------- "#section" links inside the post ----------
// The browser looks for id="x" in the main page, not inside the shadow root, so we scroll ourselves.

function findById(root: ShadowRoot, id: string) {
  try {
    return root.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
  } catch {
    return null;
  }
}

/** Leave room for the sticky site header. */
function scrollToTarget(target: HTMLElement, smooth: boolean) {
  const header = document.querySelector<HTMLElement>("header.sticky");
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const top = target.getBoundingClientRect().top + scrollY - (header?.offsetHeight ?? 0) - Math.max(margin, 12);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  scrollTo({ top, behavior: smooth && !reduce ? "smooth" : "auto" });
}

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
};

export function wireAnchorLinks(root: ShadowRoot): () => void {
  const onClick = (event: Event) => {
    const e = event as MouseEvent;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = (e.target as Element | null)?.closest?.('a[href^="#"]')?.getAttribute("href");
    const id = href && href !== "#" ? decode(href.slice(1)) : null;
    const target = id ? findById(root, id) : null;
    if (!id || !target) return;
    e.preventDefault();
    scrollToTarget(target, true);
    // The section link can be shared
    history.replaceState(history.state, "", `${location.pathname}${location.search}#${encodeURIComponent(id)}`);
  };
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
}

/**
 * Opened with /@veera/post#section: scroll there, again whenever the layout grows
 * (images load), for up to 4 seconds or until the reader scrolls.
 */
export function scrollToHash(root: ShadowRoot): () => void {
  const id = decode(location.hash.slice(1));
  const target = id ? findById(root, id) : null;
  if (!target) return () => {};
  const observer = new ResizeObserver(() => target.isConnected && scrollToTarget(target, false));
  const stop = () => {
    observer.disconnect();
    removeEventListener("wheel", stop);
    removeEventListener("touchstart", stop);
    removeEventListener("keydown", stop);
    clearTimeout(timer);
  };
  addEventListener("wheel", stop, { passive: true });
  addEventListener("touchstart", stop, { passive: true });
  addEventListener("keydown", stop);
  observer.observe(document.body);
  const timer = setTimeout(stop, 4000);
  return stop;
}
