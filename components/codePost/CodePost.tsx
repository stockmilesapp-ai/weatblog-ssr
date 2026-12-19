"use client";

import { useEffect, useRef } from "react";
import { runPostScript, scrollToHash, wireAnchorLinks, wireLangSwitch } from "./postRuntime";

type Props = {
  /** `<template shadowrootmode="open">…</template>`, already sanitized on the server */
  markup: string;
  /** The post's own script; empty when it has none */
  script: string;
};

/**
 * A code post in its own shadow root: the post's CSS stays in, ours stays out.
 * On a full page load the browser builds the shadow root from the HTML before any JavaScript runs
 * (declarative shadow DOM), so readers and Google see the post at once. After a client-side
 * navigation (e.g. "Next lesson") React sets innerHTML, which doesn't do that, so we attach it here.
 *
 * Give it key={post.id}: a new post needs a new host element.
 */
export function CodePost({ markup, script }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let root = host.shadowRoot;
    if (!root) {
      const template = host.querySelector<HTMLTemplateElement>(":scope > template[shadowrootmode]");
      root = host.attachShadow({ mode: "open" });
      if (template) {
        root.append(template.content);
        template.remove();
      }
    }

    const runnable = script.includes("weatPostRoot");
    const cleanups = [wireAnchorLinks(root), scrollToHash(root)];
    // Posts with their own script switch language themselves; older posts use data-lang buttons.
    if (!runnable) cleanups.push(wireLangSwitch(root));
    // The script can't be undone, so it runs once per shadow root, even when React runs
    // this effect twice in development.
    if (runnable && !host.dataset.ran) {
      host.dataset.ran = "1";
      runPostScript(script, root);
    }
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [script]);

  // suppressHydrationWarning: the browser has moved the template into a shadow root, so the
  // light DOM no longer matches the server HTML, and that is expected.
  return (
    <div
      ref={hostRef}
      data-code-post=""
      dangerouslySetInnerHTML={{ __html: markup }}
      suppressHydrationWarning
    />
  );
}
