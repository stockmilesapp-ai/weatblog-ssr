"use client";

import { useEffect, useRef } from "react";
import { shadowMarkup } from "@/lib/codePostShell";
import type { BuiltPost } from "@/lib/studio/buildPost";
import { isFromPreview, type PreviewContent, type ToPreview } from "./previewMessages";

const WIDTHS = { phone: 375, tablet: 768, full: null } as const;
export type PreviewWidth = keyof typeof WIDTHS;

/** What the reader page would get for this post, built in the browser from the editor's source */
function toContent(built: BuiltPost): PreviewContent {
  // Firestore images: the reader page points them at /img/{id}, so the preview does too
  const body = built.html.replace(
    /<img([^>]*?)\sdata-image-id="([A-Za-z0-9]{20})"/g,
    (_m, before: string, id: string) => `<img${before} data-image-id="${id}" src="/img/${id}"`,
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

  useEffect(() => {
    latest.current = built ? toContent(built) : null;
    send();
  }, [built]);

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
