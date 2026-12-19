"use client";

import { useEffect, useRef, useState } from "react";
import { loadImageUrl } from "@/lib/client/studioImages";
import { shadowMarkup } from "@/lib/codePostShell";
import type { BuiltPost } from "@/lib/studio/buildPost";
import { isFromPreview, type PreviewContent, type ToPreview } from "./previewMessages";

const WIDTHS = { phone: 375, tablet: 768, full: null } as const;
export type PreviewWidth = keyof typeof WIDTHS;

const IMAGE_TAG = /<img([^>]*?)\sdata-image-id="([A-Za-z0-9]{20})"/g;

/**
 * What the reader page would get for this post, built in the browser from the editor's source.
 * The reader page points images at /img/{id}, which can't see a draft's images, so the preview
 * uses the studio's own copies (read as their owner) once they're loaded.
 */
function toContent(built: BuiltPost, urls: ReadonlyMap<string, string>): PreviewContent {
  const body = built.html.replace(
    IMAGE_TAG,
    (_m, before: string, id: string) => `<img${before} data-image-id="${id}" src="${urls.get(id) ?? `/img/${id}`}"`,
  );
  return { ...shadowMarkup(body, built.css), script: built.script.includes("weatPostRoot") ? built.script : "" };
}

/**
 * The live preview: an iframe at a real width, so the post's sm: and md: breakpoints apply.
 * Inside it, /studio-preview draws the post with the reader's own component.
 */
export function PreviewFrame({ built, width }: { built: BuiltPost | null; width: PreviewWidth }) {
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
    latest.current = built ? toContent(built, urls) : null;
    send();
  }, [built, urls]);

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
