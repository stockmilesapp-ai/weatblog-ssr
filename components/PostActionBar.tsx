"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MessageIcon } from "@/components/comments/icons";
import { ChatIcon, copyLink, Icon, LinkIcon, ShareIcon, shareNatively, useCanShare, whatsappHref } from "@/components/share";
import { HeartIcon } from "@/components/statIcons";
import { useLike } from "@/components/useLike";

const UpIcon = () => (
  <Icon>
    <path d="M12 19V5" />
    <path d="M5.5 11.5 12 5l6.5 6.5" />
  </Icon>
);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function BarButton({
  label,
  onClick,
  pressed,
  describedBy,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  describedBy?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      aria-describedby={describedBy}
      title={label}
      className={`inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold tabular-nums transition-colors hover:bg-leaf/10 hover:text-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${pressed ? "text-leaf" : "text-ink"}`}
    >
      {children}
    </button>
  );
}

/**
 * Like, comments, WhatsApp, share and back to top, floating at the bottom of a post while it is
 * read: hidden for the first screen, and again once the full row at the end (`endId`) is in
 * view, so the buttons never show twice. Bottom centre, because posts use the full width and
 * phones have no room at the side.
 */
export function PostActionBar({
  postId,
  initialLikes,
  url,
  title,
  endId,
}: {
  postId: string;
  initialLikes: number;
  url: string;
  title: string;
  endId: string;
}) {
  const { liked, count, error, toggle } = useLike(postId, initialLikes);
  const canShare = useCanShare();
  const progress = useRef<HTMLDivElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let frame = 0;
    let lastY = window.scrollY;
    let readingDown = true;
    const end = document.getElementById(endId);
    const article = end?.closest("main")?.querySelector("[data-reading-area]");
    const check = () => {
      frame = 0;
      if (article && progress.current) {
        const rect = article.getBoundingClientRect();
        const distance = Math.max(1, rect.height - window.innerHeight + 65);
        const fraction = Math.min(1, Math.max(0, (65 - rect.top) / distance));
        progress.current.style.transform = `scaleX(${fraction})`;
      }
      if (Math.abs(window.scrollY - lastY) > 8) {
        readingDown = window.scrollY > lastY;
        lastY = window.scrollY;
      }
      const endInView = end ? end.getBoundingClientRect().top < window.innerHeight - 40 : false;
      const focused = actions.current?.matches(":focus-within");
      if (!focused) setShown(!readingDown && window.scrollY > window.innerHeight * 0.8 && !endInView);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const observer = new ResizeObserver(onScroll);
    if (article) observer.observe(article);
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
    };
  }, [endId]);

  // The comments open when the address is #comments (components/comments/Comments)
  const toComments = () => {
    if (window.location.hash === "#comments") {
      document.getElementById("comments")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
    } else {
      window.location.hash = "comments";
    }
  };

  const toTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
    // Keyboard and screen reader users start again from the top too
    document.querySelector<HTMLElement>("main a")?.focus({ preventScroll: true });
  };

  const copy = async () => {
    clearTimeout(timer.current);
    if (await copyLink(url)) {
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <>
    <div ref={progress} style={{ transform: "scaleX(0)" }} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-16 z-40 h-0.5 origin-left bg-leaf" />
    <div
      ref={actions}
      // inert while hidden: no focus or taps on the invisible bar
      inert={!shown}
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition duration-200 ease-out motion-reduce:transition-none ${
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      }`}
    >
      {error && (
        // Already announced by the Like button at the end of the post; shown here to see
        <p aria-hidden="true" className="pointer-events-auto max-w-sm rounded-lg bg-surface px-3 py-1.5 text-center text-sm text-muted ring-1 ring-line">
          {error}
        </p>
      )}
      <nav
        aria-label="Story actions"
        className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-surface p-1 shadow-[0_8px_24px_-12px_rgb(31_26_20/0.25)] ring-1 ring-line"
      >
        {/* The total is read out from the Like button's own count at the end of the post */}
        <BarButton label="Like" pressed={liked} onClick={toggle} describedBy={`likes-${postId}`}>
          <HeartIcon filled={liked} className="size-5" />
          {count > 0 && <span aria-hidden="true">{count}</span>}
        </BarButton>
        <BarButton label="Comments" onClick={toComments}>
          <MessageIcon className="size-5" />
        </BarButton>
        <a
          href={whatsappHref(url, title)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on WhatsApp (opens WhatsApp)"
          title="Share on WhatsApp"
          className="inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-leaf/10 hover:text-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf [&_svg]:size-5"
        >
          <ChatIcon />
        </a>
        {canShare ? (
          <BarButton label="Share" onClick={() => shareNatively(url, title)}>
            <span className="[&_svg]:size-5">
              <ShareIcon />
            </span>
          </BarButton>
        ) : (
          <BarButton label={copied ? "Link copied" : "Copy link"} onClick={copy}>
            <span className={`[&_svg]:size-5 ${copied ? "text-leaf" : ""}`}>
              <LinkIcon />
            </span>
          </BarButton>
        )}
        <span aria-hidden="true" className="mx-0.5 h-6 w-px bg-line" />
        <BarButton label="Back to top" onClick={toTop}>
          <span className="[&_svg]:size-5">
            <UpIcon />
          </span>
        </BarButton>
      </nav>
    </div>
    </>
  );
}
