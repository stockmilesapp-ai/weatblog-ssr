"use client";

// Comment editor, ported from the old app (features/comments/CommentEditor.tsx).
// Downloads as its own chunk, only when a signed-in reader can write.
// Bold, italic, lists, links (https, up to 3), 6 colours, emoji. No images, headings or outside styles.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { Mark, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { MAX_COMMENT_CHARS, MAX_COMMENT_HTML } from "./commentData";
import { BoldIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, PaletteIcon, SmileIcon, SpinnerIcon } from "./icons";
import { COMMENT_COLORS, MAX_COMMENT_LINKS, isEmptyComment, sanitizeComment, type CommentColor } from "./sanitizeComment";

const COLOR_NAMES: Record<CommentColor, string> = {
  red: "Red",
  saffron: "Saffron",
  green: "Green",
  blue: "Blue",
  purple: "Purple",
  soil: "Soil",
};

const EMOJIS = [
  "🙏", "👍", "❤️", "😊", "😂", "👏", "🎉", "🤔", "✅", "🔥",
  "🌾", "🌱", "💧", "☀️", "🌧️", "🐄", "🚜",
  "🪔", "🕉️", "📿",
  "💻", "📱",
];

/** <span data-color="green">: only the colour name is stored */
const CommentColorMark = Mark.create({
  name: "commentColor",
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => {
          const value = el.getAttribute("data-color");
          return value && (COMMENT_COLORS as readonly string[]).includes(value) ? value : null;
        },
        renderHTML: (attrs) => (attrs.color ? { "data-color": attrs.color } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-color]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

const isHttps = (url: string) => /^https:\/\/[^\s]+$/i.test(url);

type CommentEditorProps = {
  /** Keeps what was typed across the sign-in popup (sessionStorage) */
  draftKey: string;
  disabled?: boolean;
  onSubmit: (html: string) => Promise<void>;
  footer: ReactNode;
};

export default function CommentEditor({ draftKey, disabled, onSubmit, footer }: CommentEditorProps) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Ctrl+Enter: editor options are made once, so the latest submit goes through a ref
  const submitRef = useRef<() => void>(() => {});

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          defaultProtocol: "https",
          protocols: ["https"],
          isAllowedUri: (url) => isHttps(url),
          HTMLAttributes: { rel: "nofollow ugc noopener noreferrer", target: "_blank" },
        },
      }),
      CommentColorMark,
      Placeholder.configure({ placeholder: "Share your thoughts… / మీ అభిప్రాయం రాయండి…" }),
      CharacterCount.configure({ limit: MAX_COMMENT_CHARS }),
    ],
    content: readDraft(draftKey),
    editorProps: {
      attributes: {
        class:
          "comment-body min-h-24 px-3 py-2 text-base leading-relaxed focus:outline-none",
        "aria-label": "Write a comment",
      },
      handleKeyDown: (_view, event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          submitRef.current();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => saveDraft(draftKey, editor.isEmpty ? "" : editor.getHTML()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      // Before the editor mounts there is no storage yet: use the text length
      chars:
        (editor?.storage as { characterCount?: { characters?: () => number } } | undefined)?.characterCount?.characters?.() ??
        editor?.state.doc.textContent.length ??
        0,
      empty: editor?.isEmpty ?? true,
      links: editor ? countLinks(editor) : 0,
    }),
  });

  async function submit() {
    if (!editor || sending) return;
    const html = sanitizeComment(editor.getHTML());
    if (isEmptyComment(html)) return;
    if (html.length > MAX_COMMENT_HTML) {
      setError("This comment has too much formatting. Remove some colors or links.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSubmit(html);
      editor.commands.clearContent(true);
      saveDraft(draftKey, "");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Couldn't post your comment. Please try again.");
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    submitRef.current = () => void submit();
  });

  if (!editor) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-xl border border-line bg-white focus-within:border-leaf">
        <Toolbar editor={editor} links={state?.links ?? 0} />
        <EditorContent editor={editor} />
        <p className="px-3 pb-2 text-end text-xs text-muted" aria-live="polite">
          {state?.chars ?? 0} / {MAX_COMMENT_CHARS}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-[#b42318]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {footer}
        <button
          type="button"
          onClick={submit}
          disabled={disabled || sending || (state?.empty ?? true)}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-leaf px-5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending && <SpinnerIcon />}
          {sending ? "Posting…" : "Post comment"}
        </button>
      </div>
    </div>
  );
}

function countLinks(editor: Editor) {
  let count = 0;
  editor.state.doc.descendants((node) => {
    if (node.marks.some((m) => m.type.name === "link")) count++;
  });
  return count;
}

const toolButton =
  "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-cream hover:text-ink aria-pressed:bg-cream aria-pressed:text-leaf disabled:cursor-not-allowed disabled:opacity-40";

function Toolbar({ editor, links }: { editor: Editor; links: number }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      bullet: editor.isActive("bulletList"),
      ordered: editor.isActive("orderedList"),
      link: editor.isActive("link"),
      color: (editor.getAttributes("commentColor").color as CommentColor | null) ?? null,
    }),
  });
  const [panel, setPanel] = useState<"link" | "color" | "emoji" | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!panel) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setPanel(null);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [panel]);

  const chain = () => editor.chain().focus();
  const linkFull = links >= MAX_COMMENT_LINKS && !active.link;

  return (
    <div ref={box} className="relative border-b border-line">
      <div className="flex gap-0.5 overflow-x-auto p-1" role="toolbar" aria-label="Comment formatting">
        <button type="button" className={toolButton} aria-pressed={active.bold} aria-label="Bold" title="Bold (Ctrl+B)" onClick={() => chain().toggleBold().run()}>
          <BoldIcon />
        </button>
        <button type="button" className={toolButton} aria-pressed={active.italic} aria-label="Italic" title="Italic (Ctrl+I)" onClick={() => chain().toggleItalic().run()}>
          <ItalicIcon />
        </button>
        <button type="button" className={toolButton} aria-pressed={active.bullet} aria-label="Bullet list" title="Bullet list" onClick={() => chain().toggleBulletList().run()}>
          <ListIcon />
        </button>
        <button type="button" className={toolButton} aria-pressed={active.ordered} aria-label="Numbered list" title="Numbered list" onClick={() => chain().toggleOrderedList().run()}>
          <ListOrderedIcon />
        </button>
        <button
          type="button"
          className={toolButton}
          aria-pressed={active.link || panel === "link"}
          aria-label="Link"
          title={linkFull ? `Up to ${MAX_COMMENT_LINKS} links` : "Link"}
          disabled={linkFull}
          onClick={() => setPanel(panel === "link" ? null : "link")}
        >
          <LinkIcon />
        </button>
        <button
          type="button"
          className={toolButton}
          aria-pressed={panel === "color"}
          aria-label="Text color"
          title="Text color"
          onClick={() => setPanel(panel === "color" ? null : "color")}
        >
          <PaletteIcon style={active.color ? { color: `var(--color-comment-${active.color})` } : undefined} />
        </button>
        <button
          type="button"
          className={toolButton}
          aria-pressed={panel === "emoji"}
          aria-label="Emoji"
          title="Emoji"
          onClick={() => setPanel(panel === "emoji" ? null : "emoji")}
        >
          <SmileIcon />
        </button>
      </div>

      {panel === "link" && <LinkPanel editor={editor} onDone={() => setPanel(null)} />}

      {panel === "color" && (
        <div className="absolute start-1 top-full z-20 mt-1 flex items-center gap-1 rounded-lg border border-line bg-white p-2 shadow-lg">
          {COMMENT_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              title={COLOR_NAMES[color]}
              aria-label={COLOR_NAMES[color]}
              aria-pressed={active.color === color}
              onClick={() => {
                chain().setMark("commentColor", { color }).run();
                setPanel(null);
              }}
              className="size-7 cursor-pointer rounded-full ring-offset-2 ring-offset-white aria-pressed:ring-2 aria-pressed:ring-ink"
              style={{ background: `var(--color-comment-${color})` }}
            />
          ))}
          <button
            type="button"
            onClick={() => {
              chain().unsetMark("commentColor").run();
              setPanel(null);
            }}
            className="ms-1 cursor-pointer rounded-md px-2 py-1 text-xs text-muted hover:bg-cream hover:text-ink"
          >
            No color
          </button>
        </div>
      )}

      {panel === "emoji" && (
        <div className="absolute end-1 top-full z-20 mt-1 w-64 rounded-lg border border-line bg-white p-2 shadow-lg">
          <div className="grid grid-cols-7 gap-1">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => chain().insertContent(emoji).run()}
                className="flex size-8 cursor-pointer items-center justify-center rounded-md text-xl hover:bg-cream"
                aria-label={`Insert ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">More emojis: use your phone keyboard.</p>
        </div>
      )}
    </div>
  );
}

function LinkPanel({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const current = (editor.getAttributes("link").href as string | undefined) ?? "";
  const [url, setUrl] = useState(current || "https://");
  const [problem, setProblem] = useState<string | null>(null);

  function apply() {
    const value = url.trim();
    if (!value || value === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onDone();
      return;
    }
    if (!isHttps(value)) {
      setProblem("Links must start with https://");
      return;
    }
    const { empty } = editor.state.selection;
    if (empty && !editor.isActive("link")) {
      // Nothing selected: the link itself becomes the text
      editor.chain().focus().insertContent({ type: "text", text: value, marks: [{ type: "link", attrs: { href: value } }] }).insertContent(" ").run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: value }).run();
    }
    onDone();
  }

  return (
    <div className="absolute start-1 top-full z-20 mt-1 w-[min(20rem,calc(100vw-3rem))] rounded-lg border border-line bg-white p-2 shadow-lg">
      <div className="flex gap-2">
        <input
          autoFocus
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setProblem(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
            if (e.key === "Escape") onDone();
          }}
          aria-label="Link address"
          className="min-w-0 flex-1 rounded-md border border-line bg-cream px-2 py-1.5 text-sm text-ink focus:border-leaf focus:outline-none"
        />
        <button type="button" onClick={apply} className="cursor-pointer rounded-md bg-leaf px-3 text-sm font-semibold text-white">
          {current ? "Update" : "Add"}
        </button>
      </div>
      {current && (
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            onDone();
          }}
          className="mt-1 cursor-pointer text-xs text-muted hover:text-ink"
        >
          Remove link
        </button>
      )}
      {problem && <p className="mt-1 text-xs text-[#b42318]">{problem}</p>}
    </div>
  );
}

function readDraft(key: string) {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function saveDraft(key: string, html: string) {
  try {
    if (html) sessionStorage.setItem(key, html);
    else sessionStorage.removeItem(key);
  } catch {
    // private mode
  }
}
