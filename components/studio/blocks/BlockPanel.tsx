"use client";

import { useEffect, useState } from "react";
import { SpinnerIcon } from "@/components/comments/icons";
import {
  BLOCK_TYPES,
  blockIdsIn,
  draftProblem,
  OPTION_MAX,
  OPTIONS_MAX,
  QUESTION_MAX,
  TYPE_LABELS,
  type Block,
  type BlockDraft,
  type BlockType,
} from "@/lib/blocks";
import { createBlock, deleteBlock, listPostBlocks, loadBlock, setBlockOpen, updateBlock } from "@/lib/client/studioBlocks";

type Props = {
  uid: string;
  postId: string;
  /** The editor's code: which blocks are in the post */
  source: string;
  onClose: () => void;
  /** A new block's tag, for the cursor */
  onInsert: (block: Block) => void;
  /** A block was created, changed or deleted (null): the preview refreshes */
  onChanged: (id: string, block: Block | null) => void;
};

type Mode = { kind: "list" } | { kind: "new" } | { kind: "edit"; block: Block };

const EMPTY: BlockDraft = { type: "poll", question: "", options: ["", ""], multiple: false };

/** The studio's blocks: create one at the cursor, and the post's blocks with edit, open and delete */
export function BlockPanel({ uid, postId, source, onClose, onInsert, onChanged }: Props) {
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const inPost = blockIdsIn(source);
  const inPostKey = inPost.join();

  useEffect(() => {
    let active = true;
    (async () => {
      const own = await listPostBlocks(uid, postId);
      const known = new Set(own.map((b) => b.id));
      // A tag copied from another post: shown by id, if this writer may read it
      const others = await Promise.all(inPostKey.split(",").filter((id) => id && !known.has(id)).map(loadBlock));
      return [...own, ...others.filter((b): b is Block => b !== null)];
    })().then(
      (list) => {
        if (!active) return;
        setBlocks(list);
        setFailed(false);
      },
      (error) => {
        console.error("listPostBlocks failed", error);
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [uid, postId, inPostKey, attempt]);

  // Escape closes the panel
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose]);

  function replace(block: Block) {
    setBlocks((list) => list?.map((b) => (b.id === block.id ? block : b)) ?? [block]);
    onChanged(block.id, block);
  }

  async function run(work: () => Promise<void>, failure: string) {
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (error) {
      console.error(failure, error);
      setMessage(failure);
    } finally {
      setBusy(false);
    }
  }

  async function save(draft: BlockDraft) {
    if (mode.kind === "new") {
      await run(async () => {
        const block = await createBlock(uid, postId, draft);
        setBlocks((list) => [...(list ?? []), block]);
        onChanged(block.id, block);
        onInsert(block);
        setMode({ kind: "list" });
      }, "Couldn't create the block. Check your connection and try again.");
    } else if (mode.kind === "edit") {
      const block = mode.block;
      await run(async () => {
        replace(await updateBlock(block, draft));
        setMode({ kind: "list" });
      }, "Couldn't save the block. If someone has answered, its question and options are locked.");
    }
  }

  async function toggle(block: Block) {
    await run(async () => replace(await setBlockOpen(block, !block.open)), "Couldn't change the block.");
  }

  async function remove(block: Block) {
    const answers = block.answers === 1 ? "1 answer" : `${block.answers} answers`;
    if (!confirm(`Delete this block and its ${answers}? This can't be undone.`)) return;
    await run(async () => {
      await deleteBlock(block);
      setBlocks((list) => list?.filter((b) => b.id !== block.id) ?? null);
      onChanged(block.id, null);
    }, "Couldn't delete the block. Please try again.");
  }

  const used = blocks?.filter((b) => inPost.includes(b.id)) ?? [];
  const unused = blocks?.filter((b) => !inPost.includes(b.id) && b.postId === postId) ?? [];

  return (
    <aside
      aria-label="Blocks"
      className="fixed inset-0 z-30 flex flex-col overflow-y-auto border-line bg-cream shadow-lg sm:inset-y-0 sm:right-0 sm:left-auto sm:w-[26rem] sm:border-l"
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-lg font-bold text-soil">
          {mode.kind === "new" ? "New block" : mode.kind === "edit" ? "Edit block" : "Blocks"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          Close
        </button>
      </div>

      {message && (
        <p role="alert" className="border-b border-line px-4 py-2 text-sm text-[#b42318]">
          {message}
        </p>
      )}

      {mode.kind === "list" ? (
        <div className="flex flex-col gap-5 p-4">
          <button
            type="button"
            onClick={() => setMode({ kind: "new" })}
            className="h-10 cursor-pointer rounded-full bg-leaf px-5 text-sm font-semibold text-cream hover:bg-leaf/90"
          >
            New block at the cursor
          </button>
          {failed ? (
            <p className="text-sm text-[#b42318]">
              Couldn&apos;t load the blocks.{" "}
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="cursor-pointer font-semibold underline">
                Try again
              </button>
            </p>
          ) : !blocks ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <SpinnerIcon /> Loading…
            </p>
          ) : (
            <>
              <BlockList
                title="In this post"
                empty="No blocks in this post yet."
                blocks={used}
                busy={busy}
                onEdit={(block) => setMode({ kind: "edit", block })}
                onToggle={(block) => void toggle(block)}
              />
              {unused.length > 0 && (
                <BlockList
                  title="Not in the post"
                  note="Their tags are gone from the code. Deleting one also deletes its answers."
                  blocks={unused}
                  busy={busy}
                  onEdit={(block) => setMode({ kind: "edit", block })}
                  onToggle={(block) => void toggle(block)}
                  onDelete={(block) => void remove(block)}
                />
              )}
            </>
          )}
        </div>
      ) : (
        <BlockForm
          key={mode.kind === "edit" ? mode.block.id : "new"}
          initial={mode.kind === "edit" ? mode.block : EMPTY}
          editing={mode.kind === "edit"}
          locked={mode.kind === "edit" && mode.block.answers > 0}
          busy={busy}
          onSave={(draft) => void save(draft)}
          onCancel={() => setMode({ kind: "list" })}
        />
      )}
    </aside>
  );
}

function BlockList({
  title,
  note,
  empty,
  blocks,
  busy,
  onEdit,
  onToggle,
  onDelete,
}: {
  title: string;
  note?: string;
  empty?: string;
  blocks: Block[];
  busy: boolean;
  onEdit: (block: Block) => void;
  onToggle: (block: Block) => void;
  onDelete?: (block: Block) => void;
}) {
  return (
    <section>
      <h3 className="text-sm font-semibold tracking-wide text-ink/80 uppercase">{title}</h3>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
      {blocks.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {blocks.map((block) => (
            <li key={block.id} className="rounded-sm border border-line bg-paper p-3">
              <p className="text-xs text-muted">
                {TYPE_LABELS[block.type]} · {block.answers === 1 ? "1 answer" : `${block.answers} answers`} ·{" "}
                {block.open ? "Open" : "Closed"}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{block.question}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(block)}
                  className="cursor-pointer text-leaf underline-offset-4 hover:underline disabled:opacity-60"
                >
                  {block.answers > 0 ? "View" : "Edit"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onToggle(block)}
                  className="cursor-pointer text-leaf underline-offset-4 hover:underline disabled:opacity-60"
                >
                  {block.open ? "Close answering" : "Open answering"}
                </button>
                {onDelete && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDelete(block)}
                    className="cursor-pointer text-[#b42318] underline-offset-4 hover:underline disabled:opacity-60"
                  >
                    Delete block
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const field =
  "w-full rounded-sm border border-line bg-cream px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-leaf focus:outline-none disabled:opacity-70";

function BlockForm({
  initial,
  editing,
  locked,
  busy,
  onSave,
  onCancel,
}: {
  initial: BlockDraft;
  editing: boolean;
  locked: boolean;
  busy: boolean;
  onSave: (draft: BlockDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<BlockDraft>({
    ...initial,
    options: initial.options.length ? initial.options : ["", ""],
  });
  const [problem, setProblem] = useState<string | null>(null);
  const set = (patch: Partial<BlockDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setOption = (i: number, value: string) => set({ options: draft.options.map((o, j) => (j === i ? value : o)) });
  const move = (i: number, by: number) => {
    const options = [...draft.options];
    [options[i], options[i + by]] = [options[i + by], options[i]];
    set({ options });
  };

  function submit() {
    const found = draftProblem(draft);
    setProblem(found);
    if (!found) onSave(draft);
  }

  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {locked && (
        <p className="rounded-sm border-l-4 border-soil bg-paper p-3 text-sm text-ink/80">
          Locked: people have answered, so the question and options can&apos;t change.
        </p>
      )}

      <fieldset disabled={locked || busy} className="flex flex-col gap-4">
        <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
          {BLOCK_TYPES.map((type: BlockType) => (
            <button
              key={type}
              type="button"
              aria-pressed={draft.type === type}
              disabled={editing && draft.type !== type}
              onClick={() => set({ type })}
              className="cursor-pointer rounded-full border border-leaf px-3 py-1.5 text-sm font-semibold text-leaf aria-pressed:bg-leaf aria-pressed:text-cream disabled:cursor-not-allowed disabled:opacity-40"
            >
              {TYPE_LABELS[type]}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-ink/80">Question</span>
          <textarea
            value={draft.question}
            onChange={(event) => set({ question: event.target.value })}
            maxLength={QUESTION_MAX}
            rows={3}
            placeholder={draft.type === "question" ? "What would you like readers to tell you?" : "Which crop will you sow this season?"}
            className={field}
          />
        </label>

        {draft.type !== "question" && (
          <div className="flex flex-col gap-2 text-sm">
            <span className="font-semibold text-ink/80">Options</span>
            {draft.options.map((option, i) => (
              <div key={i} className="flex items-center gap-1">
                <input
                  value={option}
                  onChange={(event) => setOption(i, event.target.value)}
                  maxLength={OPTION_MAX}
                  aria-label={`Option ${i + 1}`}
                  placeholder={`Option ${i + 1}`}
                  className={field}
                />
                <IconButton label={`Move option ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑
                </IconButton>
                <IconButton
                  label={`Move option ${i + 1} down`}
                  disabled={i === draft.options.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </IconButton>
                <IconButton
                  label={`Remove option ${i + 1}`}
                  disabled={draft.options.length <= 2}
                  onClick={() => set({ options: draft.options.filter((_, j) => j !== i) })}
                >
                  ×
                </IconButton>
              </div>
            ))}
            {!locked && draft.options.length < OPTIONS_MAX && (
              <button
                type="button"
                onClick={() => set({ options: [...draft.options, ""] })}
                className="self-start cursor-pointer py-1 font-semibold text-leaf underline-offset-4 hover:underline"
              >
                Add option
              </button>
            )}
          </div>
        )}

        {draft.type === "choice" && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              checked={draft.multiple}
              onChange={(event) => set({ multiple: event.target.checked })}
              className="size-4 accent-leaf"
            />
            Readers can pick more than one
          </label>
        )}
      </fieldset>

      {problem && (
        <p role="alert" className="text-sm text-[#b42318]">
          {problem}
        </p>
      )}

      <div className="flex gap-2">
        {!locked && (
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-leaf px-5 text-sm font-semibold text-cream hover:bg-leaf/90 disabled:opacity-60"
          >
            {busy && <SpinnerIcon />} {editing ? "Save block" : "Create and insert"}
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-10 cursor-pointer items-center rounded-full border border-leaf px-5 text-sm font-semibold text-leaf hover:bg-leaf/5"
        >
          {locked ? "Back" : "Cancel"}
        </button>
      </div>
    </form>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="size-9 shrink-0 cursor-pointer rounded-sm text-base text-leaf hover:bg-leaf/10 disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}
