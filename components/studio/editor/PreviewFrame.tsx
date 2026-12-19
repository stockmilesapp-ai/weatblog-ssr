"use client";

import { useEffect, useRef, useState } from "react";
import { loadImageUrl } from "@/lib/client/studioImages";
import { BLOCK_TAG, PLACEHOLDER_ID, TYPE_LABELS, type Block } from "@/lib/blocks";
import { shadowMarkup } from "@/lib/codePostShell";
import type { BuiltPost } from "@/lib/studio/buildPost";
import { isFromPreview, type PreviewContent, type ToPreview } from "./previewMessages";

const WIDTHS = { phone: 375, tablet: 768, full: null } as const;
export type PreviewWidth = keyof typeof WIDTHS;

const IMAGE_TAG = /<img([^>]*?)\sdata-image-id="([A-Za-z0-9]{20})"/g;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Inline styles: the post's own CSS only has the Tailwind classes its code uses
const CARD = "margin:1.5rem 0;padding:1.25rem;border:1px solid #e4dccb;border-radius:12px;background:#fffdf8;font-family:system-ui,sans-serif;color:#2b2118";
const NOTE = "margin:0 0 .5rem;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#7a6a58";
const OPTION = "display:block;width:100%;margin:.5rem 0 0;padding:.6rem .9rem;border:1px solid #c9bda8;border-radius:999px;background:#fff;color:#7a6a58;font-size:15px;text-align:left";

/**
 * A block in the studio preview: the question and its options, not answerable. Readers get the
 * real card (B3). A block that isn't created yet or can't be read says so.
 */
function blockCard(id: string, block: Block | null | undefined, tag: string): string {
  if (id === PLACEHOLDER_ID) {
    const raw = /data-question\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? "";
    // The attribute arrives entity-encoded: decode it, then escape it once for the card
    const question = escapeHtml(new DOMParser().parseFromString(`<p>${raw}</p>`, "text/html").body.textContent ?? "");
    return `<div style="${CARD};border-style:dashed"><p style="${NOTE}">Block not created yet</p><p style="margin:0;font-weight:600">${question}</p><p style="margin:.5rem 0 0;font-size:14px;color:#7a6a58">Use “Create blocks” in the toolbar.</p></div>`;
  }
  if (block === undefined) return `<div style="${CARD}"><p style="${NOTE}">Loading block…</p></div>`;
  if (block === null) {
    return `<div style="${CARD};border-color:#b42318"><p style="${NOTE};color:#b42318">Block not found</p><p style="margin:0;font-size:14px">This block was deleted, or it belongs to someone else.</p></div>`;
  }
  const answers =
    block.type === "question"
      ? `<div style="${OPTION};border-radius:8px;min-height:4rem">Readers write their answer here</div>`
      : block.options.map((o) => `<div style="${OPTION}">${escapeHtml(o)}</div>`).join("");
  const kind = `${TYPE_LABELS[block.type]}${block.multiple ? " · pick any" : ""}${block.open ? "" : " · closed"}`;
  return `<div style="${CARD}"><p style="${NOTE}">${kind}</p><p style="margin:0;font-size:18px;font-weight:600">${escapeHtml(block.question)}</p>${answers}<p style="margin:.75rem 0 0;font-size:13px;color:#7a6a58">Preview only. Readers can answer once blocks go live.</p></div>`;
}

/**
 * What the reader page would get for this post, built in the browser from the editor's source.
 * The reader page points images at /img/{id}, which can't see a draft's images, so the preview
 * uses the studio's own copies (read as their owner) once they're loaded.
 */
function toContent(
  built: BuiltPost,
  urls: ReadonlyMap<string, string>,
  blocks: ReadonlyMap<string, Block | null>,
): PreviewContent {
  const body = built.html.replace(BLOCK_TAG, (tag, id: string) => blockCard(id, blocks.get(id), tag)).replace(
    IMAGE_TAG,
    (_m, before: string, id: string) => `<img${before} data-image-id="${id}" src="${urls.get(id) ?? `/img/${id}`}"`,
  );
  return { ...shadowMarkup(body, built.css), script: built.script.includes("weatPostRoot") ? built.script : "" };
}

/**
 * The live preview: an iframe at a real width, so the post's sm: and md: breakpoints apply.
 * Inside it, /studio-preview draws the post with the reader's own component.
 */
export function PreviewFrame({
  built,
  width,
  blocks,
}: {
  built: BuiltPost | null;
  width: PreviewWidth;
  /** The post's blocks by id; null when one can't be read */
  blocks: ReadonlyMap<string, Block | null>;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const latest = useRef<PreviewContent | null>(null);
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(new Map());

  const send = () => {
    const win = frameRef.current?.contentWindow;
    if (!win || !readyRef.current || !latest.current) return;
    const message: ToPreview = { type: "weat-preview:content", content: latest.current };
    win.postMessage(message, location.origin);
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (!isFromPreview(event.data)) return;
      readyRef.current = true;
      send();
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, []);

  // Load the copies this version needs; each id is read once (loadImageUrl keeps it)
  useEffect(() => {
    if (!built) return;
    let active = true;
    const ids = [...new Set([...built.html.matchAll(IMAGE_TAG)].map((m) => m[2]))].filter((id) => !urls.has(id));
    for (const id of ids) {
      loadImageUrl(id).then(
        (url) => active && setUrls((current) => new Map(current).set(id, url)),
        (error) => console.warn("Preview image not loaded", id, error),
      );
    }
    return () => {
      active = false;
    };
  }, [built, urls]);

  useEffect(() => {
    latest.current = built ? toContent(built, urls, blocks) : null;
    send();
  }, [built, urls, blocks]);

  const px = WIDTHS[width];
  return (
    <div className="flex h-full justify-center overflow-auto bg-line/40">
      <iframe
        ref={frameRef}
        src="/studio-preview"
        title="Post preview"
        className="h-full shrink-0 border-0 bg-cream"
        style={{ width: px ? `${px}px` : "100%" }}
      />
    </div>
  );
}
