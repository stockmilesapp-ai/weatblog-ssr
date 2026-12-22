// The text of a post as its own script leaves it, for agents and text tools (lib/readerCopy).
//
// Some posts build most of their words in the browser (a day-by-day plan, verse cards), so the
// saved HTML has only their opening. On Save and Publish the studio runs the post once in a
// hidden preview, in the writer's own browser, waits for the script to settle and keeps the text.
// The server cleans it again before it goes in a page, so it never has to be trusted.

import { shadowMarkup } from "@/lib/codePostShell";
import type { BuiltPost } from "@/lib/studio/buildPost";
import { isFromPreview, type ToPreview } from "./previewMessages";

/** The rules allow up to this many characters (firestore.rules, isValidBody) */
export const SNAPSHOT_MAX = 400_000;

const LOAD_MS = 15_000; // the preview page loading
// Browsers wake timers in a hidden frame only about once a second, so these are generous
const MIN_MS = 1_500; // never sooner: a script may build its page after a short timeout
const QUIET_MS = 1_200; // then no changes for this long: the script has finished
const MAX_MS = 8_000; // a script that never stops (a clock): take what is there

// What lib/readerCopy uses; everything else (classes, styles, ids) only makes it bigger
const KEEP = new Set(["href", "lang", "alt", "colspan", "rowspan", "datetime", "title", "data-weat-block"]);
const DROP = "style, script, template, noscript, svg, canvas, audio, video, iframe, link, meta, button, input, select, textarea";

/** "" when the post has no script, or the preview didn't finish in time */
export async function captureSnapshot(built: BuiltPost): Promise<string> {
  if (!built.script.includes("weatPostRoot")) return "";

  const frame = document.createElement("iframe");
  frame.src = "/studio-preview";
  frame.title = "Reader copy";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  // Laid out at a tablet width (not display:none), so scripts that measure behave as for readers
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:768px;height:1024px;border:0;visibility:hidden;pointer-events:none";

  try {
    const loaded = previewReady(frame);
    document.body.append(frame);
    await loaded;
    const message: ToPreview = {
      type: "weat-preview:content",
      content: { snapshot: true, ...shadowMarkup(built.html, built.css), script: built.script },
    };
    frame.contentWindow?.postMessage(message, location.origin);
    const root = await shadowRoot(frame);
    await settled(root);
    return plainCopy(root);
  } finally {
    frame.remove();
  }
}

function previewReady(frame: HTMLIFrameElement) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => done(new Error("The preview didn't load")), LOAD_MS);
    const onMessage = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === frame.contentWindow && isFromPreview(event.data)) done();
    };
    function done(error?: Error) {
      clearTimeout(timer);
      removeEventListener("message", onMessage);
      if (error) reject(error);
      else resolve();
    }
    addEventListener("message", onMessage);
  });
}

/** The post's shadow root, once the preview has drawn it */
function shadowRoot(frame: HTMLIFrameElement) {
  return new Promise<ShadowRoot>((resolve, reject) => {
    const started = Date.now();
    const look = () => {
      const root = frame.contentDocument?.querySelector("[data-code-post]")?.shadowRoot;
      if (root?.childNodes.length) return resolve(root);
      if (Date.now() - started > LOAD_MS) return reject(new Error("The preview didn't draw the post"));
      setTimeout(look, 50);
    };
    look();
  });
}

/** Resolves after MIN_MS once nothing has changed for QUIET_MS, or after MAX_MS */
function settled(root: ShadowRoot) {
  return new Promise<void>((resolve) => {
    const started = Date.now();
    let lastChange = started;
    const observer = new MutationObserver(() => {
      lastChange = Date.now();
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true });
    // Checked from this page, which is visible, so its own timer isn't slowed down
    const timer = setInterval(() => {
      const now = Date.now();
      const done = now - started >= MAX_MS || (now - started >= MIN_MS && now - lastChange >= QUIET_MS);
      if (!done) return;
      clearInterval(timer);
      observer.disconnect();
      resolve();
    }, 100);
  });
}

function plainCopy(root: ShadowRoot) {
  const copy = document.createElement("div");
  for (const node of root.childNodes) copy.append(node.cloneNode(true));
  copy.querySelectorAll(DROP).forEach((el) => el.remove());
  copy.querySelectorAll("*").forEach((el) => {
    for (const name of el.getAttributeNames()) if (!KEEP.has(name)) el.removeAttribute(name);
  });
  return copy.textContent?.trim() ? copy.innerHTML : "";
}
