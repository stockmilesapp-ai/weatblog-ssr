"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { listCategories } from "@/lib/client/studioWrites";
import { MAX_TAGS, normalizeTags, TITLE_MAX, toCategory } from "@/lib/studio/postFields";

export type Settings = {
  /** Empty: the title comes from <title> or <h1> */
  title: string;
  /** Empty: <meta name="keywords"> */
  tags: string[];
  /** null: <meta name="category"> */
  category: string | null;
  commentsClosed: boolean;
};

type Props = {
  value: Settings;
  onChange: (next: Settings) => void;
  /** What the HTML gives when the writer leaves a setting empty */
  fromHtml: { title: string | null; keywords: string[]; category: string | null };
  disabled?: boolean;
};

const field =
  "rounded-sm border border-line bg-cream px-3 py-1.5 text-sm text-ink placeholder:text-muted focus:border-leaf focus:outline-none";

/** The post's title, category, topics and comments setting, above the editor */
export function PostSettings({ value, onChange, fromHtml, disabled = false }: Props) {
  const set = (patch: Partial<Settings>) => onChange({ ...value, ...patch });

  return (
    <fieldset disabled={disabled} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2">
      <legend className="sr-only">Post settings</legend>
      <label className="flex min-w-60 flex-1 items-center gap-2 text-sm">
        <span className="font-semibold text-ink/80">Title</span>
        <input
          value={value.title}
          onChange={(event) => set({ title: event.target.value })}
          maxLength={TITLE_MAX}
          placeholder={fromHtml.title ?? "From <title> if empty"}
          className={`${field} min-w-0 flex-1`}
        />
      </label>
      <CategoryInput
        category={value.category ?? fromHtml.category}
        onChange={(category) => set({ category })}
      />
      <TagsInput tags={value.tags.length ? value.tags : fromHtml.keywords} onChange={(tags) => set({ tags })} />
      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink/80">
        <input
          type="checkbox"
          checked={!value.commentsClosed}
          onChange={(event) => set({ commentsClosed: !event.target.checked })}
          className="size-4 accent-leaf"
        />
        Comments on
      </label>
    </fieldset>
  );
}

/** One category. Existing ones are suggested; a new one can be typed ("Farming " → "farming"). */
function CategoryInput({ category, onChange }: { category: string | null; onChange: (next: string | null) => void }) {
  const listId = useId();
  const [known, setKnown] = useState<string[]>([]);
  const [text, setText] = useState(category ?? "");

  // When the category changes from outside (the HTML's <meta>), the box follows
  const [prev, setPrev] = useState(category);
  if (prev !== category) {
    setPrev(category);
    setText(category ?? "");
  }

  useEffect(() => {
    listCategories().then(setKnown, () => setKnown([]));
  }, []);

  function commit(raw: string) {
    const next = toCategory(raw);
    setText(next ?? "");
    if (next !== category) onChange(next);
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="font-semibold text-ink/80">Category</span>
      <input
        list={listId}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          if (known.includes(event.target.value)) commit(event.target.value); // picked from the list
        }}
        onBlur={() => commit(text)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit(text);
          }
        }}
        placeholder="e.g. farming"
        className={`${field} w-40`}
      />
      <datalist id={listId}>
        {known.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </label>
  );
}

/** Topics as chips: Enter or a comma adds, × or Backspace removes, at most five */
function TagsInput({ tags, onChange }: { tags: string[]; onChange: (next: string[]) => void }) {
  const [text, setText] = useState("");
  const full = tags.length >= MAX_TAGS;

  function add(raw: string) {
    const next = normalizeTags([...tags, ...raw.split(",")]);
    if (next.join() !== tags.join()) onChange(next);
    setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if ((event.key === "Enter" || event.key === ",") && text.trim()) {
      event.preventDefault();
      add(text);
    } else if (event.key === "Backspace" && !text && tags.length) {
      onChange(tags.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="font-semibold text-ink/80">Topics</span>
      {tags.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-leaf/10 py-0.5 ps-2.5 pe-1 text-leaf">
          {tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            aria-label={`Remove topic ${tag}`}
            className="cursor-pointer rounded-full px-1.5 leading-5 hover:bg-leaf/20"
          >
            ×
          </button>
        </span>
      ))}
      {!full && (
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => text.trim() && add(text)}
          placeholder={tags.length ? "Add topic" : `Up to ${MAX_TAGS}, e.g. soil`}
          aria-label="Post topics"
          className={`${field} w-36`}
        />
      )}
    </div>
  );
}
