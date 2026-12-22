"use client";

import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { GoogleG, SpinnerIcon } from "@/components/comments/icons";
import { signIn, signOut, useAuth } from "@/lib/client/auth";
import { WE_FARM_AT_PATH } from "@/components/WeFarmAtLink";
import { JournalForm } from "./JournalForm";

export const NEW_JOURNAL_PATH = `${WE_FARM_AT_PATH}/new`;

/**
 * The right side of the We Farm At poster. Who is signed in is known only in the browser, so the
 * server and the first render show grey bars of the same size, then:
 * signed out: Google sign-in (the same sign-in as comments; a first sign-in makes a reader account)
 * signed in, step "start": the "Start a crop journal" button to /we-farm-at/new
 * signed in, step "new": a welcome line and the way back, where the crop form will go
 * and, when signed in, the reader's photo, name and a Sign out button under it.
 */
export function StartActions({ step }: { step: "start" | "new" }) {
  const { status, viewer, signingIn, error } = useAuth();

  if (status === "loading") {
    return (
      <div role="status" className="flex flex-col items-stretch gap-2.5 sm:items-end">
        <span className="h-10 w-full animate-pulse rounded-lg bg-line/70 motion-reduce:animate-none sm:w-52" />
        <span className="h-5 w-full animate-pulse rounded bg-line/50 motion-reduce:animate-none sm:w-44" />
        <span className="sr-only">Checking whether you’re signed in…</span>
      </div>
    );
  }

  if (!viewer) {
    return (
      <div className="flex flex-col items-stretch gap-2 sm:items-end">
        <button
          type="button"
          onClick={() => void signIn()}
          disabled={signingIn}
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#747775] bg-white px-5 text-sm font-medium text-[#1f1f1f] hover:border-ink disabled:cursor-wait disabled:opacity-70"
        >
          {signingIn ? <SpinnerIcon /> : <GoogleG />}
          Continue with Google
        </button>
        {error && (
          <p role="alert" className="text-sm text-danger sm:text-right">
            {error}
          </p>
        )}
        <p className="text-center text-xs text-muted sm:text-right">
          Your email is never shown.{" "}
          <Link href="/privacy" className="font-semibold text-leaf underline-offset-4 hover:underline">
            Privacy
          </Link>
        </p>
      </div>
    );
  }

  if (viewer.status === "blocked") {
    return <p className="text-sm text-muted sm:text-right">Your account can’t start a crop journal right now.</p>;
  }

  const name = viewer.name ?? "you";

  return (
    <div className="flex flex-col items-stretch gap-2.5 sm:items-end">
      {step === "start" ? (
        <Link
          href={NEW_JOURNAL_PATH}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-ledger px-5 text-sm font-bold text-on-ledger no-underline transition-[background-color,transform] duration-150 hover:bg-ledger-hover active:bg-ledger-press motion-safe:active:scale-96 pointer-coarse:h-11"
        >
          Start a crop journal
        </Link>
      ) : (
        <Link href={WE_FARM_AT_PATH} className="py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline sm:text-right">
          <span aria-hidden="true">←</span> Back to We Farm At
        </Link>
      )}
      <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-end">
        <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
          <Avatar name={name} photo={viewer.photo} size="size-7" />
          <span className="truncate">
            <span className="sr-only">Signed in as </span>
            <span className="font-semibold text-ink">{name}</span>
          </span>
        </span>
        <button
          type="button"
          onClick={() => void signOut()}
          className="shrink-0 cursor-pointer rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-leaf hover:border-leaf pointer-coarse:py-2"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

/** The welcome line on /we-farm-at/new */
export function Greeting() {
  const { status, viewer } = useAuth();
  const first = viewer?.name?.split(" ")[0];
  if (status === "signed-out") return <>Sign in with Google to start your crop journal.</>;
  return first ? <>Welcome, {first}. Tell other farmers about this crop.</> : <>Tell other farmers about this crop.</>;
}

/** The crop form under the poster, once we know the farmer is signed in */
export function NewJournal() {
  const { status, viewer } = useAuth();
  if (status === "loading") {
    return <div role="status" aria-label="Loading the form" className="h-96 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" />;
  }
  if (!viewer || viewer.status === "blocked") return null;
  return <JournalForm viewer={viewer} />;
}
