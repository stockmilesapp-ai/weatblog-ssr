"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SpinnerIcon } from "@/components/comments/icons";
import type { EditablePost, StudioPost } from "@/lib/client/studioPosts";
import { deletePost, listRevisions, savePost, type Revision } from "@/lib/client/studioWrites";
import { buildCustomPost, type BuiltPost } from "@/lib/studio/buildPost";
import { bytes, cardFields, MAX_BODY_BYTES, TITLE_MAX } from "@/lib/studio/postFields";
import { formatDate } from "@/lib/text";
import { checkImageFiles, uploadImage, type UploadedImage } from "@/lib/client/studioImages";
import { parseSource } from "@/lib/studio/customHtml";
import { CODE_AI_PROMPT } from "@/lib/studio/codeTemplates";
import { useTheme } from "@/components/Appearance";
import type { Theme } from "@/lib/theme";
import { CodeEditor, type CodeEditorInstance } from "./CodeEditor";
import { PostSettings, type Settings } from "./PostSettings";
import { BlockPanel } from "@/components/studio/blocks/BlockPanel";
import { createBlock, loadBlock } from "@/lib/client/studioBlocks";
import { BLOCK_TAG, blockIdsIn, blockTag, draftProblem, PLACEHOLDER_ID, type Block, type BlockType } from "@/lib/blocks";
import { setTailwindStyles } from "./monacoSetup";
import { PreviewFrame, type PreviewWidth } from "./PreviewFrame";
import { captureSnapshot, SNAPSHOT_MAX } from "./captureSnapshot";

type View = "code" | "split" | "preview";
type Status = "draft" | "published";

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
// Drafts save themselves this long after typing stops (published posts never do)
const AUTOSAVE_MS = 3000;

// <img src="photo.jpg">: a file on the writer's computer, not uploaded yet
const LOCAL_IMG = /<img\b[^>]*?\ssrc\s*=\s*["'](?!https?:|data:|blob:|\/)([^"']+)["']/gi;
const fileNameOf = (src: string) => {
  const name = src.split(/[?#]/)[0].split("/").pop() ?? "";
  try {
    return decodeURIComponent(name).toLowerCase();
  } catch {
    return name.toLowerCase();
  }
};

/**
 * The settings boxes for a saved post. A value that's the same as what the HTML gives is left
 * empty, so the box keeps following the HTML (<title>, <meta name="keywords"> and "category").
 */
function initialSettings(post: StudioPost | null, source: string): Settings {
  if (!post) return { title: "", tags: [], category: null, commentsClosed: false };
  const html = source.trim() ? parseSource(source) : null;
  return {
    title: post.title === (html?.title ?? "").trim().slice(0, TITLE_MAX) ? "" : post.title,
    tags: post.tags.join() === (html?.keywords ?? []).join() ? [] : post.tags,
    category: post.category === (html?.category ?? null) ? null : post.category,
    commentsClosed: post.commentsClosed,
  };
}

const settingsKey = (s: Settings) => JSON.stringify([s.title.trim(), s.tags, s.category, s.commentsClosed]);

/**
 * Where text goes when the writer hasn't clicked in the editor yet: the end of the post's root
 * div (just before the script), else before </body>, else the end. Not line 1, before <!DOCTYPE>.
 */
function fallbackInsert(source: string, text: string) {
  const bodyEnd = source.search(/<\/body>/i);
  const script = source.slice(0, bodyEnd < 0 ? undefined : bodyEnd).search(/<script\b(?![^>]*\bsrc=)/i);
  const limit = script >= 0 ? script : bodyEnd;
  const at = limit >= 0 ? (script >= 0 ? source.lastIndexOf("</div>", limit) : limit) : -1;
  if (at < 0) return `${source}\n${text}\n`;
  return `${source.slice(0, at)}${text}\n${source.slice(at)}`;
}

const placeholdersIn = (source: string) => [...source.matchAll(BLOCK_TAG)].filter((m) => m[1] === PLACEHOLDER_ID);

/** A problem the writer can fix (shown as it is), unlike a network or rules failure */
class WriterError extends Error {}

/** The Code editor: Monaco, the live preview, and saving. */
export function CodeWorkbench({
  initial,
  uid,
  handle,
}: {
  initial: EditablePost;
  uid: string;
  handle: string | null;
}) {
  const router = useRouter();
  const [source, setSource] = useState(initial.source);
  const [savedSource, setSavedSource] = useState(initial.source);
  const [settings, setSettings] = useState(() => initialSettings(initial.post, initial.source));
  const [savedSettings, setSavedSettings] = useState(() => settingsKey(settings));
  const [copied, setCopied] = useState(false);
  const [post, setPost] = useState<StudioPost | null>(initial.post);
  const [built, setBuilt] = useState<BuiltPost | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "note"; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const appearance = useTheme();
  const [previewTheme, setPreviewTheme] = useState<Theme | null>(null);
  const moreId = useId();
  const [view, setView] = useState<View>("split");
  const [width, setWidth] = useState<PreviewWidth>("full");
  const savingRef = useRef(false);
  const [uploading, setUploading] = useState(0);
  const editorRef = useRef<CodeEditorInstance | null>(null);
  // Set once the writer clicks or types in the editor: until then, its cursor is at line 1
  const editorUsed = useRef(false);
  const [panelOpen, setPanelOpen] = useState(false);
  // The post's blocks for the preview: null = missing or not readable
  const [blocks, setBlocks] = useState<ReadonlyMap<string, Block | null>>(new Map());
  const [creatingBlocks, setCreatingBlocks] = useState(false);
  const insertRef = useRef<HTMLInputElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);

  const localImages = [...source.matchAll(LOCAL_IMG)].map((m) => m[1]);
  const placeholders = placeholdersIn(source).length;

  const dirty = source !== savedSource || settingsKey(settings) !== savedSettings;
  const status: Status = post?.status ?? "draft";
  // An old post with only html: saving from here would replace it with an empty one
  const noSource = !!post && !initial.source.trim() && !!initial.html.trim();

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

  const save = useCallback(
    async (next: Status, { auto = false } = {}) => {
      if (savingRef.current || noSource) return;
      if (uploading) {
        if (!auto) setMessage({ kind: "note", text: "Wait for the images to finish uploading." });
        return;
      }
      savingRef.current = true;
      setSaving(true);
      if (!auto) setMessage(null);
      const startSource = source;
      const startSettings = settings;
      try {
        const result = await buildCustomPost(startSource);
        const title = (startSettings.title.trim() || result.title || "").trim().slice(0, TITLE_MAX);
        if (next === "published" && placeholdersIn(startSource).length) {
          throw new WriterError("Some blocks aren’t created yet. Use “Create blocks” first.");
        }
        if (next === "published" && [...startSource.matchAll(LOCAL_IMG)].length) {
          throw new WriterError("Some images point to files on your computer. Use “Link images” first.");
        }
        if (next === "published" && !title) {
          throw new WriterError("Add a <title> or an <h1> before publishing.");
        }
        if (bytes(result.html) + bytes(result.css) + bytes(startSource) > MAX_BODY_BYTES) {
          throw new WriterError("This post is too big to save. Remove some content or split it into two posts.");
        }
        // Save and Publish only (autosave keeps drafts, which nobody reads): the text the post's own
        // script builds, so agents can read it too. Never stops a save: without it, readers lose nothing.
        let snapshot = "";
        if (!auto) {
          snapshot = await captureSnapshot(result).catch((error) => {
            console.warn("Reader copy skipped", error);
            return "";
          });
          const total = bytes(result.html) + bytes(result.css) + bytes(startSource) + bytes(snapshot);
          if (snapshot.length > SNAPSHOT_MAX || total > MAX_BODY_BYTES) snapshot = "";
        }
        const saved = await savePost({
          postId: initial.id,
          uid,
          title,
          status: next,
          html: result.html,
          css: result.css,
          source: startSource,
          snapshot,
          fields: cardFields(result.html, result.description),
          tags: startSettings.tags.length ? startSettings.tags : result.keywords,
          category: startSettings.category ?? result.category,
          commentsClosed: startSettings.commentsClosed,
          previous: post,
          cleanup: !auto,
        });
        setPost(saved);
        setSavedSource(startSource);
        setSavedSettings(settingsKey(startSettings));
        setFailed(false);
        if (!auto && next === "published" && status === "draft") {
          setMessage({ kind: "note", text: "Published. Readers see it within a minute." });
        }
      } catch (error) {
        if (error instanceof WriterError) {
          setMessage({ kind: "error", text: error.message });
        } else {
          console.error("savePost failed", error);
          setFailed(true);
          setMessage({
            kind: "error",
            text: auto ? "Autosave failed. Check your connection." : "Couldn't save. Check your connection and try again.",
          });
        }
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [initial.id, noSource, post, source, settings, status, uid, uploading],
  );

  // Autosave: drafts only, so a live post never changes while the writer types
  useEffect(() => {
    if (!dirty || status !== "draft" || saving || failed || noSource || uploading) return;
    const timer = setTimeout(() => void save("draft", { auto: true }), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [dirty, status, saving, failed, noSource, uploading, save]);

  /** Uploads the files one batch each; a failed one is named, the rest carry on */
  async function uploadFiles(files: File[]) {
    const { accepted, problems } = checkImageFiles(files);
    const errors = [...problems];
    setUploading((n) => n + accepted.length);
    const results = await Promise.all(
      accepted.map(async (file) => {
        try {
          return { file, image: await uploadImage(file, initial.id) };
        } catch (error) {
          console.error("uploadImage failed", error);
          errors.push(`${file.name}: ${error instanceof Error ? error.message : "upload failed"}.`);
          return { file, image: null };
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
    setMessage(errors.length ? { kind: "error", text: errors.join(" ") } : null);
    return results.filter((r): r is { file: File; image: UploadedImage } => r.image !== null);
  }

  /** At the cursor, as one undo step; at the end when the editor isn't there (Preview view) */
  function insertAtCursor(text: string) {
    const editor = editorRef.current;
    const selection = editor?.getSelection();
    if (!editor || !selection || view === "preview" || !editorUsed.current) {
      setSource((current) => fallbackInsert(current, text));
      return;
    }
    editor.executeEdits("weatblog", [{ range: selection, text, forceMoveMarkers: true }]);
    editor.focus();
  }

  async function insertImages(files: File[]) {
    const uploaded = await uploadFiles(files);
    const tags = uploaded.map(
      ({ image }) =>
        `<img data-image-id="${image.id}" alt="" width="${image.width}" height="${image.height}" class="my-6 h-auto w-full rounded-xl">`,
    );
    if (tags.length) insertAtCursor(tags.join("\n"));
  }

  /** src="photo.jpg" → the uploaded file with the same name, as data-image-id */
  async function linkLocalImages(files: File[]) {
    const wanted = new Set(localImages.map(fileNameOf));
    const matching = files.filter((f) => wanted.has(f.name.toLowerCase()));
    if (!matching.length) {
      setMessage({ kind: "error", text: `None of the chosen files match: ${[...wanted].join(", ")}` });
      return;
    }
    const uploaded = await uploadFiles(matching);
    const byName = new Map(uploaded.map(({ file, image }) => [file.name.toLowerCase(), image]));
    setSource((current) =>
      current.replace(LOCAL_IMG, (tag, src: string) => {
        const image = byName.get(fileNameOf(src));
        return image ? tag.replace(/\ssrc\s*=\s*["'][^"']+["']/i, ` data-image-id="${image.id}"`) : tag;
      }),
    );
  }

  // ⌘S / Ctrl+S outside the editor too (inside, Monaco's own action calls the same save)
  const saveCurrent = useCallback(() => void save(status), [save, status]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveCurrent();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [saveCurrent]);

  // Ask before leaving with changes that aren't saved yet
  const unsafe = dirty || saving || uploading > 0;
  useEffect(() => {
    if (!unsafe) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", onBeforeUnload);
    return () => removeEventListener("beforeunload", onBeforeUnload);
  }, [unsafe]);

  // Load the blocks the code names, for the preview's cards
  const blockKey = blockIdsIn(source).join();
  useEffect(() => {
    const missing = blockKey.split(",").filter((id) => id && !blocks.has(id));
    if (!missing.length) return;
    let active = true;
    Promise.all(missing.map(async (id) => [id, await loadBlock(id)] as const)).then((found) => {
      if (active) setBlocks((current) => new Map([...current, ...found]));
    });
    return () => {
      active = false;
    };
  }, [blockKey, blocks]);

  const blockChanged = useCallback((id: string, block: Block | null) => {
    setBlocks((current) => new Map(current).set(id, block));
  }, []);

  /** The AI's <div data-weat-block="new" data-type=… data-question=… data-options="A|B"> tags */
  async function createPlaceholderBlocks() {
    setCreatingBlocks(true);
    const problems: string[] = [];
    const made = new Map<string, string>(); // placeholder tag → real tag
    for (const [tag] of placeholdersIn(source)) {
      const el = new DOMParser().parseFromString(tag, "text/html").body.firstElementChild;
      const type = (el?.getAttribute("data-type") ?? "poll") as BlockType;
      const draft = {
        type,
        question: el?.getAttribute("data-question") ?? "",
        options: (el?.getAttribute("data-options") ?? "").split("|").filter((o) => o.trim()),
        multiple: el?.getAttribute("data-multiple") === "true",
      };
      const problem = ["poll", "choice", "question"].includes(type) ? draftProblem(draft) : "Unknown block type.";
      if (problem) {
        problems.push(`“${draft.question || tag.slice(0, 40)}”: ${problem}`);
        continue;
      }
      try {
        const block = await createBlock(uid, initial.id, draft);
        made.set(tag, blockTag(block.id));
        blockChanged(block.id, block);
      } catch (error) {
        console.error("createBlock failed", error);
        problems.push(`“${draft.question}”: couldn't create it.`);
      }
    }
    setSource((current) => {
      let next = current;
      for (const [tag, real] of made) next = next.replace(tag, real);
      return next;
    });
    setMessage(problems.length ? { kind: "error", text: problems.join(" ") } : null);
    setCreatingBlocks(false);
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(CODE_AI_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ kind: "error", text: "Couldn't copy the prompt." });
    }
  }

  async function remove() {
    if (!post) return;
    const name = post.title || "this untitled post";
    if (!confirm(`Delete "${name}"? Its images, versions and comments go too. This can't be undone.`)) return;
    setSaving(true);
    try {
      await deletePost(post, uid);
      // Nothing left to lose: don't ask again on the way out
      setSavedSource(source);
      setSavedSettings(settingsKey(settings));
      router.push("/studio/posts");
    } catch (error) {
      console.error("deletePost failed", error);
      setMessage({ kind: "error", text: "Couldn't delete the post. Please try again." });
      setSaving(false);
    }
  }

  const viewHref = post?.status === "published" && post.slug && handle ? `/@${handle}/${post.slug}` : null;
  const warnings = built?.warnings ?? [];

  return (
    <div data-studio-wide="" className="flex h-[calc(100dvh-3.5rem)] flex-col overflow-auto">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2">
        <Link
          href="/studio/posts"
          onClick={(event) => {
            if (unsafe && !confirm("Leave without saving? Your changes will be lost.")) event.preventDefault();
          }}
          className="inline-block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          ← Your posts
        </Link>
        <p className="flex min-w-0 flex-1 items-baseline gap-2 text-sm max-sm:order-last max-sm:basis-full">
          <span className="min-w-0 truncate font-semibold text-ink">
            {settings.title.trim() || built?.title || post?.title || "Untitled"}
          </span>{" "}
          <span role="status" className="shrink-0"><SaveStatus saving={saving} dirty={dirty} failed={failed} post={post} /></span>
        </p>
        {post && (
          <>
            <Versions postId={post.id} onRestore={setSource} />
            <button type="button" popoverTarget={moreId} className="cursor-pointer px-1 py-2 text-sm font-semibold text-leaf">
              More
            </button>
            <div id={moreId} popover="auto" className="fixed inset-0 m-auto w-64 rounded-xl border border-line bg-surface p-3 text-sm font-semibold text-ink shadow-xl backdrop:bg-black/25">
              <div className="mb-2 flex items-center justify-between border-b border-line px-2 pb-2">
                Post actions
                <button type="button" className="cursor-pointer p-1 text-leaf" popoverTarget={moreId} popoverTargetAction="hide">Close</button>
              </div>
              {viewHref && (
                <Link href={viewHref} target="_blank" className="block rounded-lg p-3 text-leaf hover:bg-paper">
                  View published post<span className="sr-only"> (opens in a new tab)</span>
                </Link>
              )}
              {status === "published" && (
                <button type="button" popoverTarget={moreId} popoverTargetAction="hide" disabled={saving || noSource}
                  className="block w-full cursor-pointer rounded-lg p-3 text-left hover:bg-paper disabled:opacity-60"
                  onClick={() => { if (confirm("Unpublish this story and save it as a draft?")) void save("draft"); }}>
                  Unpublish
                </button>
              )}
              <button type="button" popoverTarget={moreId} popoverTargetAction="hide" onClick={() => void remove()} disabled={saving}
                className="block w-full cursor-pointer rounded-lg p-3 text-left text-danger hover:bg-paper disabled:opacity-60">
                Delete post
              </button>
            </div>
          </>
        )}
        <div className="flex items-center gap-2">
          {status === "draft" && (
            <ActionButton onClick={() => void save("draft")} disabled={saving || noSource}>Save draft</ActionButton>
          )}
          <ActionButton primary onClick={() => void save("published")} disabled={saving || noSource}>
            {status === "draft" ? "Publish" : "Update"}
          </ActionButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-paper/60 px-4 py-2">
        <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
        {view !== "code" && <Segmented label="Preview width" options={WIDTHS} value={width} onChange={setWidth} />}
        {view !== "code" && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted">Preview</span>
            <Segmented<Theme> label="Reader preview theme"
              options={[{ value: "day", label: "Day" }, { value: "night", label: "Night" }]}
              value={previewTheme ?? appearance} onChange={setPreviewTheme} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton onClick={() => void copyPrompt()}>{copied ? "Copied" : "Copy AI prompt"}</ActionButton>
          <ActionButton onClick={() => insertRef.current?.click()} disabled={noSource}>
            Insert image
          </ActionButton>
          <ActionButton onClick={() => setPanelOpen(true)} disabled={noSource}>
            Insert block
          </ActionButton>
          {placeholders > 0 && (
            <ActionButton onClick={() => void createPlaceholderBlocks()} disabled={noSource || creatingBlocks}>
              Create blocks ({placeholders})
            </ActionButton>
          )}
          {localImages.length > 0 && (
            <ActionButton onClick={() => linkRef.current?.click()} disabled={noSource}>
              Link images ({localImages.length})
            </ActionButton>
          )}
          <FilePicker inputRef={insertRef} onFiles={(files) => void insertImages(files)} />
          <FilePicker inputRef={linkRef} onFiles={(files) => void linkLocalImages(files)} />
          {uploading > 0 && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted">
              <SpinnerIcon /> Uploading {uploading} {uploading === 1 ? "image" : "images"}…
            </p>
          )}
        </div>
        <p className="text-xs text-muted">⌘S saves. Drafts also save themselves as you type.</p>
      </div>

      <details className="border-b border-line bg-surface">
        <summary className="w-fit cursor-pointer px-4 py-2 text-sm font-semibold text-leaf">Post settings</summary>
        <PostSettings
        value={settings}
        onChange={setSettings}
        fromHtml={{ title: built?.title ?? null, keywords: built?.keywords ?? [], category: built?.category ?? null }}
        disabled={noSource}
        />
      </details>

      {noSource && (
        <p role="alert" className="border-b border-line bg-paper px-4 py-2 text-sm text-ink/80">
          This post has no source code, so it can&apos;t be edited here yet. Saving is off to keep it safe.
        </p>
      )}

      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`border-b border-line px-4 py-2 text-sm ${message.kind === "error" ? "text-danger" : "text-ink/80"}`}
        >
          {message.text}
        </p>
      )}

      {(buildError || warnings.length > 0) && (
        <div role="status" className="border-b border-line px-4 py-2 text-sm">
          {buildError && <p className="text-danger">{buildError}</p>}
          {warnings.map((warning) => (
            <p key={warning} className="text-ink/80">
              {warning}
            </p>
          ))}
        </div>
      )}

      {/* Split: side by side on wide screens, one above the other on a phone */}
      <div className={`grid min-h-80 flex-1 ${view === "split" ? "grid-rows-2 lg:grid-cols-2 lg:grid-rows-1" : ""}`}>
        {view !== "preview" && (
          <div className="min-h-0 border-line lg:border-r">
            <CodeEditor
              value={source}
              onChange={setSource}
              onSave={saveCurrent}
              onReady={(editor) => {
                editorRef.current = editor;
                editor.onDidFocusEditorText(() => (editorUsed.current = true));
              }}
            />
          </div>
        )}
        {view !== "code" && (
          <div className="min-h-0 border-t border-line lg:border-t-0">
            <PreviewFrame theme={previewTheme ?? appearance} built={built} width={width} blocks={blocks} />
          </div>
        )}
      </div>
      {panelOpen && (
        <BlockPanel
          uid={uid}
          postId={initial.id}
          source={source}
          onClose={() => setPanelOpen(false)}
          onInsert={(block) => insertAtCursor(blockTag(block.id))}
          onChanged={blockChanged}
        />
      )}
    </div>
  );
}

function SaveStatus({
  saving,
  dirty,
  failed,
  post,
}: {
  saving: boolean;
  dirty: boolean;
  failed: boolean;
  post: StudioPost | null;
}) {
  const text = saving
    ? "Saving…"
    : failed
      ? "Not saved"
      : dirty
        ? "Unsaved changes"
        : post
          ? post.status === "published"
            ? "Published"
            : "Draft saved"
          : "Not saved yet";
  return (
    <span role="status" className="ml-1 text-xs text-muted">
      · {text}
    </span>
  );
}

function ActionButton({
  primary = false,
  ...props
}: { primary?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-9 cursor-pointer items-center rounded-lg px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
        primary ? "bg-leaf text-page hover:bg-leaf/90" : "border border-line bg-surface text-leaf hover:border-leaf"
      }`}
    />
  );
}

/** The last five saved versions; restoring puts one in the editor, unsaved, so it can be checked first */
function Versions({ postId, onRestore }: { postId: string; onRestore: (source: string) => void }) {
  const [open, setOpen] = useState(false);
  const [revisions, setRevisions] = useState<Revision[] | null>(null);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Close on Escape or a click outside the menu
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setRevisions(null);
    setFailed(false);
    try {
      setRevisions(await listRevisions(postId));
    } catch (error) {
      console.error("listRevisions failed", error);
      setFailed(true);
    }
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-expanded={open}
        className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
      >
        Versions
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-72 max-sm:fixed max-sm:inset-x-3 max-sm:top-32 max-sm:w-auto rounded-sm border border-line bg-page p-2 shadow-md">
          {failed ? (
            <p className="p-2 text-sm text-danger">Couldn&apos;t load the versions.</p>
          ) : !revisions ? (
            <p className="flex items-center gap-2 p-2 text-sm text-muted">
              <SpinnerIcon /> Loading…
            </p>
          ) : revisions.length === 0 ? (
            <p className="p-2 text-sm text-muted">No saved versions yet. Save or Publish keeps one.</p>
          ) : (
            <ul>
              {revisions.map((rev) => (
                <li key={rev.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirm("Put this version in the editor? Your current code is replaced until you save.")) return;
                      onRestore(rev.source);
                      setOpen(false);
                    }}
                    className="w-full cursor-pointer rounded-sm px-2 py-2 text-left text-sm hover:bg-paper"
                  >
                    <span className="block truncate font-semibold text-ink">{rev.title || "Untitled"}</span>
                    <span className="text-xs text-muted">
                      {rev.savedAt
                        ? `${formatDate(rev.savedAt)}, ${new Date(rev.savedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`
                        : "Just now"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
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
    <div role="group" aria-label={label} className="flex rounded-lg bg-surface p-1 ring-1 ring-line">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink aria-pressed:bg-paper aria-pressed:text-leaf"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A hidden file input; the visible button clicks it */
function FilePicker({
  inputRef,
  onFiles,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onFiles: (files: File[]) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      multiple
      hidden
      onChange={(event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = ""; // the same file can be picked again
        if (files.length) onFiles(files);
      }}
    />
  );
}
