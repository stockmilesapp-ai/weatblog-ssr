"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Appearance } from "@/components/Appearance";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/comments/Avatar";
import { GoogleG, SpinnerIcon } from "@/components/comments/icons";
import { canUseStudio, requestWriterRole, signIn, signOut, useAuth } from "@/lib/client/auth";
import { canSeeTraffic } from "@/lib/client/studioTraffic";
import { NO_COUNT_KEY } from "@/lib/traffic";

/**
 * The studio frame: its own quiet header, and the studio only for approved writers.
 * Everyone else sees why, at the same URL, so after signing in they land where they asked to go.
 * Who may do what is decided by the Firestore rules; this only shows the right screen.
 */
export function StudioGate({ children }: { children: ReactNode }) {
  const { status, viewer } = useAuth();
  // The editor takes the whole window. Decided by the address, not by looking for the editor in
  // the page: Next keeps pages you left hidden in the document, so a hidden editor would still count.
  const wide = WIDE.test(usePathname());
  const writer = viewer !== null && canUseStudio(viewer);

  // A writer's own visits to the blog shouldn't count as readers': mark this browser
  useEffect(() => {
    if (!writer) return;
    try {
      localStorage.setItem(NO_COUNT_KEY, "1");
    } catch {
      // private mode: their visits may count, which is harmless
    }
  }, [writer]);

  const content =
    status === "loading" ? (
      <p className="flex items-center gap-2 text-muted" role="status">
        <SpinnerIcon /> Loading…
      </p>
    ) : !viewer ? (
      <SignInCard />
    ) : writer ? (
      children
    ) : viewer.status === "blocked" ? (
      <Notice title="This account can't use the studio">
        If you think this is a mistake, write to the address on the{" "}
        <Link href="/privacy" className="font-semibold text-leaf underline underline-offset-4">
          Privacy
        </Link>{" "}
        page.
      </Notice>
    ) : viewer.role === "reader" ? (
      <RequestWriter />
    ) : (
      <Notice title="Waiting for approval">
        Your request to write on WeAtBlog has been sent. You can use the studio as soon as it&apos;s approved.
      </Notice>
    );

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          <p className="flex shrink-0 items-baseline gap-3">
            <Link href="/" className="font-logo text-base sm:text-xl text-soil no-underline" aria-label="WeAtBlog home">
              WeAt Blog
            </Link>
            <span className="hidden text-sm font-semibold text-muted sm:inline">Studio</span>
          </p>
          <div className="ml-auto"><Appearance compact /></div>
          {viewer && (
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden sm:block"><Avatar name={viewer.name ?? ""} photo={viewer.photo} size="size-7" /></span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-block shrink-0 cursor-pointer py-1 text-xs sm:text-sm font-semibold text-leaf underline-offset-4 hover:underline"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      {wide && writer ? (
        <main className="w-full flex-1">{content}</main>
      ) : (
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col md:flex-row md:gap-10 md:px-4">
          {writer && <StudioNav admin={canSeeTraffic(viewer.role)} />}
          <main className="min-w-0 flex-1 px-4 pt-8 pb-16 md:px-0 md:pt-10">{content}</main>
        </div>
      )}
    </>
  );
}

/** The editor's pages: a new post, and editing one */
const WIDE = /^\/studio\/posts\/(new|[^/]+\/edit)\/?$/;

const NAV = [
  { href: "/studio", label: "Dashboard", exact: true },
  { href: "/studio/posts", label: "Posts", exact: false },
  { href: "/studio/comments", label: "Comments", exact: false },
] as const;

/** Only for the site owner, who alone may read the visit counts */
const TRAFFIC = { href: "/studio/traffic", label: "Traffic", exact: false } as const;

/** A side menu on wide screens; on a phone, a row of tabs under the header. */
function StudioNav({ admin }: { admin: boolean }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  const items = admin ? [...NAV, TRAFFIC] : NAV;
  return (
    <nav aria-label="Studio" className="border-b border-line md:w-44 md:shrink-0 md:border-b-0 md:pt-10">
      <ul className="flex gap-1 overflow-x-auto px-2 md:sticky md:top-24 md:flex-col md:gap-0.5 md:px-0">
        {items.map((item) => {
          const current = item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={`block px-3 py-3 text-sm font-semibold no-underline md:rounded-sm md:py-2 ${
                  current
                    ? "text-leaf max-md:shadow-[inset_0_-2px_0_var(--wb-leaf)] md:bg-leaf/10"
                    : "text-ink/75 hover:text-leaf md:hover:bg-line/40"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="max-w-prose">
      <h1 className="text-2xl font-bold text-soil">{title}</h1>
      <p className="mt-3 leading-relaxed text-ink/80">{children}</p>
    </section>
  );
}

function SignInCard() {
  const { signingIn, error } = useAuth();
  return (
    <section className="max-w-prose">
      <h1 className="text-2xl font-bold text-soil">Sign in to the studio</h1>
      <p className="mt-3 leading-relaxed text-ink/80">The studio is where writers write and publish their posts.</p>
      <button
        type="button"
        onClick={() => void signIn("writer")}
        disabled={signingIn}
        className="mt-6 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] hover:border-ink disabled:cursor-wait disabled:opacity-70"
      >
        {signingIn ? <SpinnerIcon /> : <GoogleG />}
        Continue with Google
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

function RequestWriter() {
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  async function send() {
    setState("sending");
    try {
      await requestWriterRole();
    } catch (e) {
      console.error("requestWriterRole failed", e);
      setState("failed");
    }
  }
  return (
    <section className="max-w-prose">
      <h1 className="text-2xl font-bold text-soil">Write on WeAtBlog</h1>
      <p className="mt-3 leading-relaxed text-ink/80">
        You&apos;re signed in as a reader. Ask to become a writer, and you can use the studio once it&apos;s approved.
      </p>
      <button
        type="button"
        onClick={() => void send()}
        disabled={state === "sending"}
        className="mt-6 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-leaf px-5 text-sm font-semibold text-page hover:bg-leaf/90 disabled:cursor-wait disabled:opacity-70"
      >
        {state === "sending" && <SpinnerIcon />}
        Request to become a writer
      </button>
      {state === "failed" && (
        <p role="alert" className="mt-3 text-sm text-danger">
          Couldn&apos;t send the request. Please try again.
        </p>
      )}
    </section>
  );
}
