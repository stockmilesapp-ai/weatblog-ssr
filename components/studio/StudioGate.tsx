"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { GoogleG, SpinnerIcon } from "@/components/comments/icons";
import { canUseStudio, requestWriterRole, signIn, signOut, useAuth } from "@/lib/client/auth";

/**
 * The studio frame: its own quiet header, and the studio only for approved writers.
 * Everyone else sees why, at the same URL, so after signing in they land where they asked to go.
 * Who may do what is decided by the Firestore rules; this only shows the right screen.
 */
export function StudioGate({ children }: { children: ReactNode }) {
  const { status, viewer } = useAuth();

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-cream">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <p className="flex items-baseline gap-3">
            <Link href="/" className="font-logo text-xl tracking-[1px] text-soil no-underline" aria-label="WeAtBlog home">
              WeAt Blog
            </Link>
            <span className="text-sm font-semibold text-muted">Studio</span>
          </p>
          {viewer && (
            <div className="flex items-center gap-3">
              <Avatar name={viewer.name ?? ""} photo={viewer.photo} size="size-7" />
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-block cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      {/* The editor marks itself data-studio-wide: then the frame gives it the whole width and height */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-10 pb-16 has-[[data-studio-wide]]:max-w-none has-[[data-studio-wide]]:p-0">
        {status === "loading" ? (
          <p className="flex items-center gap-2 text-muted" role="status">
            <SpinnerIcon /> Loading…
          </p>
        ) : !viewer ? (
          <SignInCard />
        ) : canUseStudio(viewer) ? (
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
        )}
      </main>
    </>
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
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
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
        className="mt-6 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-leaf px-5 text-sm font-semibold text-cream hover:bg-leaf/90 disabled:cursor-wait disabled:opacity-70"
      >
        {state === "sending" && <SpinnerIcon />}
        Request to become a writer
      </button>
      {state === "failed" && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          Couldn&apos;t send the request. Please try again.
        </p>
      )}
    </section>
  );
}
