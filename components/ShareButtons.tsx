"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Line icons in the text's colour (24×24, stroked), like the rest of the frame
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
const ChatIcon = () => (
  <Icon>
    <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
    <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z" />
  </Icon>
);
const ShareIcon = () => (
  <Icon>
    <path d="M12 3v12" />
    <path d="M7.5 7.5 12 3l4.5 4.5" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </Icon>
);
const LinkIcon = () => (
  <Icon>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
  </Icon>
);

function copyTheOldWay(text: string) {
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.append(box);
  box.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

const PILL =
  "inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink no-underline transition-colors hover:border-leaf hover:text-leaf";

/**
 * Share a post: WhatsApp (opens the app or WhatsApp Web with the title and link ready), the
 * phone's own share sheet where the browser has one, and Copy link. The link already shows a
 * proper preview card (title, description, picture) from the page's share tags.
 */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The share sheet exists only in some browsers (mostly phones), so it's known only here
  useEffect(() => {
    const has = typeof navigator.share === "function";
    if (has) queueMicrotask(() => setCanShare(true));
    return () => clearTimeout(timer.current);
  }, []);

  // Tagged, so the studio's visit totals can count readers who came from WhatsApp
  const whatsappLink = new URL(url);
  whatsappLink.searchParams.set("utm_source", "whatsapp");
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${title}\n${whatsappLink.href}`)}`;

  const share = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      // Closed without sharing, or not allowed: nothing to tell the reader
    }
  };

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      // Older browsers, or the clipboard not allowed: the old way, through a hidden text box
      setCopied(copyTheOldWay(url) ? "yes" : "failed");
    }
    timer.current = setTimeout(() => setCopied(null), 2500);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={PILL}>
        <ChatIcon />
        WhatsApp
        <span className="sr-only"> (opens WhatsApp)</span>
      </a>
      {canShare && (
        <button type="button" onClick={share} className={PILL}>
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
