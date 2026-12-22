"use client";

import { useEffect, useState } from "react";
import { CodePost } from "@/components/codePost/CodePost";
import { isToPreview, type FromPreview, type PreviewContent } from "./previewMessages";

/**
 * Inside the preview iframe: the post drawn by the reader's own CodePost component, at the iframe's
 * real width, so sm: and md: breakpoints, the post's script and its language switch all behave
 * as they will for readers. The editor sends each new version; a new key gives it a fresh shadow root.
 */
export function PreviewSurface() {
  const [content, setContent] = useState<{ version: number; value: PreviewContent } | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Only the studio page that holds this iframe may send content
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (!isToPreview(event.data)) return;
      const value = event.data.content;
      setContent((prev) => ({ version: (prev?.version ?? 0) + 1, value }));
    };
    addEventListener("message", onMessage);
    const ready: FromPreview = { type: "weat-preview:ready" };
    if (window.parent !== window) window.parent.postMessage(ready, location.origin);
    return () => removeEventListener("message", onMessage);
  }, []);

  if (!content) return null;
  return (
    <article className="overflow-x-clip">
      {content.value.propertyCss && <style>{content.value.propertyCss}</style>}
      <CodePost snapshot={content.value.snapshot} key={content.version} markup={content.value.markup} script={content.value.script} />
    </article>
  );
}
