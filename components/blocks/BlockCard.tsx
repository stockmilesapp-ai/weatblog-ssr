"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { SpinnerIcon } from "@/components/comments/icons";
import { AGE_GROUPS, AGE_LABELS, ANSWER_TEXT_MAX, TYPE_LABELS, type AgeGroup, type PublicBlock } from "@/lib/blocks";
import type { MyAnswer } from "@/lib/client/blockAnswers";

// Firebase downloads only when it's needed: the reader sends an answer, or answered before here.
const answers = () => import("@/lib/client/blockAnswers");

// This browser remembers which blocks it answered (and the age group sent with each), the
// reader's age group choice, and an answer started before a Google redirect sign-in.
const answeredKey = (id: string) => `weatblog-answered-${id}`;
const AGE_KEY = "weatblog-age-group";
const PENDING_KEY = "weatblog-pending-answer";

type Remembered = { age: AgeGroup | null };
const isAge = (value: unknown): value is AgeGroup => AGE_GROUPS.includes(value as AgeGroup);

function readRemembered(id: string): Remembered | null {
  try {
    const raw = localStorage.getItem(answeredKey(id));
    if (!raw) return null;
    const age = (JSON.parse(raw) as Remembered).age;
    return { age: isAge(age) ? age : null };
  } catch {
    return null;
  }
}
const remember = (id: string, value: Remembered | null) => {
  try {
    if (value) localStorage.setItem(answeredKey(id), JSON.stringify(value));
    else localStorage.removeItem(answeredKey(id));
  } catch {}
};
/** The reader's age group, "skip", or null when never asked */
function readAgeChoice(): AgeGroup | "skip" | null {
  try {
    const value = localStorage.getItem(AGE_KEY);
    return value === "skip" || isAge(value) ? value : null;
  } catch {
    return null;
  }
}
const saveAgeChoice = (value: AgeGroup | "skip") => {
  try {
    localStorage.setItem(AGE_KEY, value);
  } catch {}
};

type Phase =
  | "checking" // reading the reader's earlier answer
  | "answering"
  | "choosing" // nobody signed in: Google or without signing in
  | "sending"
  | "answered"
  | "closed";

/** One question in a post: answer it, see your answer, remove it. Results come later (B4). */
/** An answer started before a Google redirect sign-in, for this block (the effect below clears it) */
function takePending(block: PublicBlock): { choices: string[]; text: string } {
  try {
    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null");
    if (pending?.blockId !== block.id) return { choices: [], text: "" };
    return {
      choices: Array.isArray(pending.choices) ? pending.choices.filter((c: unknown) => block.options.includes(c as string)) : [],
      text: typeof pending.text === "string" ? pending.text.slice(0, ANSWER_TEXT_MAX) : "",
    };
  } catch {
    return { choices: [], text: "" };
  }
}

/**
 * One question in a post: answer it, see your answer, remove it. Results come later (B4).
 * Rendered only in the browser (CodePost portals it in after mount), so the initial state may
 * read this browser's storage.
 */
export function BlockCard({ block }: { block: PublicBlock }) {
  const [remembered] = useState(() => readRemembered(block.id));
  const [pending] = useState(() => takePending(block));
  const [phase, setPhase] = useState<Phase>(remembered ? "checking" : block.open ? "answering" : "closed");
  const [choices, setChoices] = useState<string[]>(pending.choices);
  const [text, setText] = useState(pending.text);
  const [mine, setMine] = useState<MyAnswer | null>(null);
  const [age, setAge] = useState<AgeGroup | null>(null);
  const [askAge, setAskAge] = useState(false);
  // Just sent here (thanks), or found from before (you answered)
  const [justSent, setJustSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = useId();

  useEffect(() => {
    try {
      if (JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null")?.blockId === block.id) {
        sessionStorage.removeItem(PENDING_KEY);
      }
    } catch {}
  }, [block.id]);

  // An answer from before: this browser remembers answering, so read it
  useEffect(() => {
    if (!remembered) return;
    let active = true;
    answers()
      .then((m) => m.loadMyAnswer(block.id))
      .then(
        ({ answer, open }) => {
          if (!active) return;
          if (answer) {
            setMine(answer);
            setAge(remembered.age);
            setPhase("answered");
          } else {
            // Removed elsewhere, or the session is gone (signed out, browser data cleared)
            remember(block.id, null);
            setPhase((open ?? block.open) ? "answering" : "closed");
          }
        },
        () => active && setPhase(block.open ? "answering" : "closed"),
      );
    return () => {
      active = false;
    };
  }, [block, remembered]);

  const answer: MyAnswer | null =
    block.type === "question"
      ? text.trim()
        ? { choices: [], text: text.trim() }
        : null
      : choices.length
        ? { choices, text: null }
        : null;

  function toggle(option: string) {
    setError(null);
    if (block.multiple) setChoices((c) => (c.includes(option) ? c.filter((o) => o !== option) : [...c, option]));
    else setChoices([option]);
  }

  /** After a refusal: already answered somewhere else, or closed meanwhile, or blocked */
  async function explainRefusal() {
    const m = await answers();
    const { answer: existing, open } = await m.loadMyAnswer(block.id).catch(() => ({ answer: null, open: null }));
    if (existing) {
      setMine(existing);
      remember(block.id, { age: null });
      setPhase("answered");
    } else if (open === false) {
      setPhase("closed");
    } else {
      setPhase("answering");
      setError("Your answer wasn't accepted. If this keeps happening, your account may not be allowed to answer.");
    }
  }

  async function send(how?: "google" | "anonymous") {
    if (!answer) return;
    setError(null);
    setBusy(true);
    try {
      const m = await answers();
      const who = await m.whoIsAnswering();
      if (!who && !how) {
        setPhase("choosing");
        return;
      }
      if (!who && how === "google") {
        // A redirect sign-in reloads the page: keep the answer for when it comes back
        sessionStorage.setItem(PENDING_KEY, JSON.stringify({ blockId: block.id, ...answer }));
        await m.signIn();
        sessionStorage.removeItem(PENDING_KEY);
        if ((await m.whoIsAnswering()) !== "google") {
          setPhase("choosing");
          return;
        }
      }
      setPhase("sending");
      const choice = readAgeChoice();
      const ageGroup = isAge(choice) ? choice : null;
      try {
        await m.sendAnswer(block.id, answer, ageGroup);
      } catch (error) {
        if (error instanceof m.AnswerError && error.message === "refused") return await explainRefusal();
        setPhase("answering");
        setError(error instanceof Error ? error.message : "Couldn't send your answer. Please try again.");
        return;
      }
      remember(block.id, { age: ageGroup });
      setMine(answer);
      setAge(ageGroup);
      setAskAge(choice === null);
      setJustSent(true);
      setPhase("answered");
    } catch (error) {
      console.error("answer failed", error);
      setPhase("answering");
      setError("Couldn't send your answer. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function chooseAge(value: AgeGroup | "skip") {
    saveAgeChoice(value);
    setAskAge(false);
    if (value === "skip" || age) return;
    // This answer has none yet: add it (an age group can be added once, never changed)
    try {
      await (await answers()).addAgeGroup(block.id, value);
      setAge(value);
      remember(block.id, { age: value });
    } catch (error) {
      console.error("addAgeGroup failed", error);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await (await answers()).removeAnswer(block.id);
      remember(block.id, null);
      setMine(null);
      setAge(null);
      setAskAge(false);
      setPhase(block.open ? "answering" : "closed");
    } catch (error) {
      console.error("removeAnswer failed", error);
      setError("Couldn't remove your answer. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const locked = phase !== "answering";
  const shown = mine ?? answer;

  return (
    <section
      aria-label={TYPE_LABELS[block.type]}
      className="mx-auto my-6 block max-w-2xl rounded-xl border border-line bg-cream p-5 text-left font-sans text-base leading-normal font-normal text-ink not-italic"
    >
      <p className="mb-1 text-xs tracking-wider text-muted uppercase">
        {TYPE_LABELS[block.type]}
        {block.multiple && " · pick any"}
      </p>
      <h3 className="text-lg font-semibold text-ink" id={`${name}-q`}>
        {block.question}
      </h3>

      {block.type === "question" ? (
        phase === "answered" && mine ? (
          <p className="mt-2 rounded-lg border border-line bg-white px-3.5 py-2.5 whitespace-pre-wrap">{mine.text}</p>
        ) : (
          <div className="mt-2">
            <textarea
              aria-labelledby={`${name}-q`}
              value={text}
              disabled={locked}
              maxLength={ANSWER_TEXT_MAX}
              rows={3}
              placeholder={phase === "closed" ? "Answering is closed" : "Write your answer"}
              onChange={(event) => {
                setError(null);
                setText(event.target.value);
              }}
              className="block min-h-18 w-full rounded-lg border border-[#d9cdb8] bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted focus:border-leaf focus:outline-none disabled:opacity-70"
            />
            {!locked && (
              <p className="mt-1 text-right text-xs text-muted">
                {text.length}/{ANSWER_TEXT_MAX}
              </p>
            )}
          </div>
        )
      ) : (
        <fieldset aria-labelledby={`${name}-q`} disabled={locked} className="mt-1">
          {block.options.map((option) => {
            const picked = (shown?.choices ?? []).includes(option);
            return (
              <label
                key={option}
                className={`mt-2 flex items-center gap-3 rounded-full border px-3.5 py-2.5 text-[15px] ${
                  picked ? "border-leaf bg-leaf/10 font-semibold" : "border-[#d9cdb8] bg-white"
                } ${locked ? "cursor-default" : "cursor-pointer hover:border-leaf"} ${
                  phase === "closed" ? "opacity-70" : ""
                } has-focus-visible:outline-2 has-focus-visible:outline-leaf`}
              >
                <input
                  type={block.multiple ? "checkbox" : "radio"}
                  name={name}
                  checked={picked}
                  onChange={() => toggle(option)}
                  className="size-4 shrink-0 accent-leaf"
                />
                {option}
              </label>
            );
          })}
        </fieldset>
      )}

      <div aria-live="polite" className="mt-4">
        {error && (
          <p role="alert" className="mb-3 text-sm text-[#b42318]">
            {error}
          </p>
        )}

        {phase === "checking" && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <SpinnerIcon /> Checking your answer…
          </p>
        )}

        {phase === "answering" && (
          <button
            type="button"
            disabled={!answer || busy}
            onClick={() => void send()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-leaf px-5 text-sm font-semibold text-cream hover:bg-leaf/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <SpinnerIcon />} Send answer
          </button>
        )}

        {phase === "choosing" && (
          <div>
            <p className="text-sm text-ink/80">How would you like to answer?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void send("google")}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-leaf px-5 text-sm font-semibold text-cream hover:bg-leaf/90 disabled:opacity-60"
              >
                {busy && <SpinnerIcon />} Answer with Google
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void send("anonymous")}
                className="inline-flex h-10 cursor-pointer items-center rounded-full border border-leaf px-5 text-sm font-semibold text-leaf hover:bg-leaf/5 disabled:opacity-60"
              >
                Answer without signing in
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPhase("answering")}
                className="inline-flex h-10 cursor-pointer items-center px-2 text-sm font-semibold text-muted underline-offset-4 hover:underline"
              >
                Back
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">
              With Google, your name and photo may appear next to written answers. Without signing in, you show as
              “Reader”.{" "}
              <Link href="/privacy" className="underline underline-offset-2">
                Privacy
              </Link>
            </p>
          </div>
        )}

        {phase === "sending" && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <SpinnerIcon /> Sending your answer…
          </p>
        )}

        {phase === "answered" && (
          <div>
            <p className="text-sm font-semibold text-leaf">
              {justSent ? "Thanks, your answer is in." : "You answered this."}
            </p>
            {askAge ? (
              <div className="mt-3">
                <p className="text-sm text-ink/80">Your age group? Optional, and asked only once.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AGE_GROUPS.map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => void chooseAge(group)}
                      className="h-9 cursor-pointer rounded-full border border-leaf px-3.5 text-sm font-semibold text-leaf hover:bg-leaf/5"
                    >
                      {AGE_LABELS[group]}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void chooseAge("skip")}
                    className="h-9 cursor-pointer px-2 text-sm font-semibold text-muted underline-offset-4 hover:underline"
                  >
                    Skip
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted">
                {age ? `Age group: ${AGE_LABELS[age]}` : "No age group"} ·{" "}
                <button
                  type="button"
                  onClick={() => setAskAge(true)}
                  className="cursor-pointer font-semibold text-leaf underline-offset-4 hover:underline"
                >
                  change
                </button>
              </p>
            )}
            {askAge && age && (
              <p className="mt-1 text-xs text-muted">A new choice applies to your next answers.</p>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void remove()}
              className="mt-3 inline-flex cursor-pointer items-center gap-2 py-1 text-sm font-semibold text-[#b42318] underline-offset-4 hover:underline disabled:opacity-60"
            >
              {busy && <SpinnerIcon />} Remove my answer
            </button>
          </div>
        )}

        {phase === "closed" && <p className="text-sm text-muted">Answering is closed.</p>}
      </div>
    </section>
  );
}
