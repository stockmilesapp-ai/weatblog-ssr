"use client";

// What the share row at the end of a post and the floating bar have in common
import { useEffect, useState, type ReactNode } from "react";

// Line icons in the text's colour (24×24, stroked), like the rest of the frame
export function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
export const ChatIcon = () => (
  <Icon>
    <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
    <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z" />
  </Icon>
);
export const ShareIcon = () => (
  <Icon>
    <path d="M12 3v12" />
    <path d="M7.5 7.5 12 3l4.5 4.5" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </Icon>
);
export const LinkIcon = () => (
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

export const PILL =
  "inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink no-underline transition-colors hover:border-leaf hover:text-leaf";


/** WhatsApp (the app, or WhatsApp Web) with the title and link ready; tagged, so the studio's
 * visit totals can count readers who came from WhatsApp */
export function whatsappHref(url: string, title: string) {
  const link = new URL(url);
  link.searchParams.set("utm_source", "whatsapp");
  return `https://wa.me/?text=${encodeURIComponent(`${title}\n${link.href}`)}`;
}

/** The phone's own share sheet; closed without sharing or not allowed: nothing to tell */
export async function shareNatively(url: string, title: string) {
  try {
    await navigator.share({ title, url });
  } catch {}
}

/** The clipboard, or the old way where it isn't allowed; true when copied */
export async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return copyTheOldWay(url);
  }
}

/** Whether the browser has a share sheet (mostly phones); known only after the page loads */
export function useCanShare() {
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    if (typeof navigator.share === "function") queueMicrotask(() => setCanShare(true));
  }, []);
  return canShare;
}
