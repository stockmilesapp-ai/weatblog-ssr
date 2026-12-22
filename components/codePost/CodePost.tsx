"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BlockCard } from "@/components/blocks/BlockCard";
import { blockSlot, type PublicBlock } from "@/lib/blocks";
import { enhanceReading } from "./reading";
import { runPostScript, scrollToHash, wireAnchorLinks, wireLangSwitch } from "./postRuntime";

type Props = {
  /**
   * The public page includes a plain reader copy before the sanitized shadow template.
   * Its own slot keeps it out of the rendered post (lib/readerCopy).
   */
  markup: string;
  snapshot?: boolean;
  /** The post's own script; empty when it has none */
  script: string;
  /** The questions in the post: each card fills its <slot> in the shadow root */
  blocks?: PublicBlock[];
};

/**
 * A code post in its own shadow root: the post's CSS stays in, ours stays out.
 * On a full page load the browser builds the shadow root from the HTML before any JavaScript runs
 * (declarative shadow DOM), so readers and Google see the post at once. After a client-side
 * navigation (e.g. "Next lesson") React sets innerHTML, which doesn't do that, so we attach it here.
 *
 * Give it key={post.id}: a new post needs a new host element.
 */
export function CodePost({ markup, script, snapshot, blocks = [] }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<{ block: PublicBlock; el: HTMLElement }[]>([]);

  // Each card lives in the host's light DOM with slot="…", so the browser shows it where the tag
  // was. Outside the shadow root it gets the site's styles, not the post's.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !blocks.length) return;
    const made = blocks.map((block) => {
      const el = document.createElement("div");
      el.slot = blockSlot(block.id);
      host.append(el);
      return { block, el };
    });
    setSlots(made);
    return () => {
      made.forEach(({ el }) => el.remove());
      setSlots([]);
    };
  }, [blocks]);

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
    if (!snapshot) cleanups.push(enhanceReading(root));
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [script, snapshot]);

  // suppressHydrationWarning: the browser has moved the template into a shadow root, so the
  // light DOM no longer matches the server HTML, and that is expected.
  return (
    <>
      <div
        ref={hostRef}
        data-code-post=""
        dangerouslySetInnerHTML={{ __html: markup }}
        suppressHydrationWarning
      />
      {slots.map(({ block, el }) => createPortal(<BlockCard block={block} />, el, block.id))}
    </>
  );
}
