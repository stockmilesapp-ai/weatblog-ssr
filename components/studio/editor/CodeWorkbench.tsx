"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buildCustomPost, type BuiltPost } from "@/lib/studio/buildPost";
import type { EditablePost } from "@/lib/client/studioPosts";
import { CodeEditor } from "./CodeEditor";
import { setTailwindStyles } from "./monacoSetup";
import { PreviewFrame, type PreviewWidth } from "./PreviewFrame";

type View = "code" | "split" | "preview";

const VIEWS: { value: View; label: string }[] = [
  { value: "code", label: "Code" },
  { value: "split", label: "Split" },
  { value: "preview", label: "Preview" },
];

const WIDTHS: { value: PreviewWidth; label: string }[] = [
  { value: "phone", label: "Phone" },
  { value: "tablet", label: "Tablet" },
  { value: "full", label: "Full" },
];

// The preview waits until typing pauses, so slow phones keep up
const BUILD_DELAY_MS = 300;

/**
 * The Code editor: Monaco on one side, the live preview on the other. Module S3 only shows the
 * post; saving comes in S4, so nothing here writes to Firestore.
 */
export function CodeWorkbench({ initial }: { initial: EditablePost }) {
  const [source, setSource] = useState(initial.source);
  const [built, setBuilt] = useState<BuiltPost | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [view, setView] = useState<View>("split");
  const [width, setWidth] = useState<PreviewWidth>("full");
  const dirty = source !== initial.source;

  // Rebuild the preview when the source changes (after a short pause)
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      buildCustomPost(source).then(
        (next) => {
          if (!active) return;
          setTailwindStyles(next.styles);
          setBuilt(next);
          setBuildError(null);
        },
        (error: unknown) => {
          if (!active) return;
          console.error("buildCustomPost failed", error);
          setBuildError(error instanceof Error ? error.message : "The CSS couldn't be built.");
        },
      );
    }, BUILD_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [source]);

  // Nothing is saved yet: ask before leaving with changes
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", onBeforeUnload);
    return () => removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const warnings = built?.warnings ?? [];

  return (
    <div data-studio-wide="" className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-4 py-2">
        <Link
          href="/studio"
          onClick={(event) => {
            if (dirty && !confirm("Leave without saving? Your changes will be lost.")) event.preventDefault();
          }}
          className="inline-block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          ← Your posts
        </Link>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
          {built?.title || initial.post.title || "Untitled"}
        </p>
        <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
        {view !== "code" && <Segmented label="Preview width" options={WIDTHS} value={width} onChange={setWidth} />}
      </div>

      <p className="border-b border-line bg-paper px-4 py-2 text-sm text-ink/80">
        Saving comes in the next step. Changes here are lost when you leave.
      </p>

      {(buildError || warnings.length > 0) && (
        <div role="status" className="border-b border-line px-4 py-2 text-sm">
          {buildError && <p className="text-[#b42318]">{buildError}</p>}
          {warnings.map((warning) => (
            <p key={warning} className="text-ink/80">
              {warning}
            </p>
          ))}
        </div>
      )}

      {/* Split: side by side on wide screens, one above the other on a phone */}
      <div className={`grid min-h-0 flex-1 ${view === "split" ? "grid-rows-2 lg:grid-cols-2 lg:grid-rows-1" : ""}`}>
        {view !== "preview" && (
          <div className="min-h-0 border-line lg:border-r">
            <CodeEditor value={source} onChange={setSource} />
          </div>
        )}
        {view !== "code" && (
          <div className="min-h-0 border-t border-line lg:border-t-0">
            <PreviewFrame built={built} width={width} />
          </div>
        )}
      </div>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-sm border border-line">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="cursor-pointer px-3 py-1.5 text-sm font-semibold text-leaf aria-pressed:bg-leaf aria-pressed:text-cream"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
