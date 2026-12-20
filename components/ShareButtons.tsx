"use client";

import { useEffect, useRef, useState } from "react";
import { ChatIcon, copyLink, LinkIcon, PILL, ShareIcon, shareNatively, useCanShare, whatsappHref } from "@/components/share";

/**
 * Share a post: WhatsApp (opens the app or WhatsApp Web with the title and link ready), the
 * phone's own share sheet where the browser has one, and Copy link. The link already shows a
 * proper preview card (title, description, picture) from the page's share tags.
 */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const canShare = useCanShare();
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    setCopied((await copyLink(url)) ? "yes" : "failed");
    timer.current = setTimeout(() => setCopied(null), 2500);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={whatsappHref(url, title)} target="_blank" rel="noopener noreferrer" className={PILL}>
        <ChatIcon />
        WhatsApp
        <span className="sr-only"> (opens WhatsApp)</span>
      </a>
      {canShare && (
        <button type="button" onClick={() => shareNatively(url, title)} className={PILL}>
          <ShareIcon />
          Share
        </button>
      )}
      <button type="button" onClick={copy} className={PILL}>
        <LinkIcon />
        {copied === "yes" ? "Copied" : copied === "failed" ? "Couldn't copy" : "Copy link"}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied === "yes" ? "Link copied" : copied === "failed" ? "Couldn't copy the link" : ""}
      </span>
    </div>
  );
}
