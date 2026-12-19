// Interactive blocks: shared by the studio (B2), the reader page (B3) and the results (B4).
// The limits match firestore.rules, which is what really enforces them.
//
//   blocks/{blockId}                    the block
//   blocks/{blockId}/responses/{uid}    one answer per person
//   blocks/{blockId}/demographics/{uid} an optional age group, read only by the block's owner
//
// In a post, a block is <div data-weat-block="{blockId}"></div>.

export const BLOCK_TYPES = ["poll", "choice", "question"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const QUESTION_MAX = 300;
export const OPTION_MAX = 100;
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 10;
export const ANSWER_TEXT_MAX = 280;

/** Optional, asked once with a reader's first answer; never shown to other readers */
export const AGE_GROUPS = ["<25", "25-40", "40-60", "60+"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export type Block = {
  id: string;
  ownerUid: string;
  postId: string;
  type: BlockType;
  question: string;
  /**
   * Labels. An answer's choices are labels from this list (the rules can check that, but not a
   * list of objects). They can't change once anyone has answered.
   */
  options: string[];
  /** Choice only: more than one option may be picked */
  multiple: boolean;
  open: boolean;
  /** How many people have answered; moved by one in the same batch as each answer */
  answers: number;
};

export type BlockResponse = {
  uid: string;
  anonymous: boolean;
  /** From the Google sign-in; null for anonymous readers, shown as "Reader" */
  name: string | null;
  photo: string | null;
  /** Poll and choice: the picked labels. Question: empty */
  choices: string[];
  /** Question only */
  text: string | null;
  /** Hidden by the block's owner: other readers don't see it */
  hidden: boolean;
};

/** Block ids are Firestore auto-ids, like post ids */
export const isBlockId = (id: string | undefined): id is string => !!id && /^[A-Za-z0-9]{20}$/.test(id);

/** The tag a writer puts in a post */
export const blockTag = (id: string) => `<div data-weat-block="${id}"></div>`;

/** A Firestore document's data as a Block, or null when it isn't one */
export function toBlock(id: string, data: Record<string, unknown> | undefined): Block | null {
  if (!data || !BLOCK_TYPES.includes(data.type as BlockType) || typeof data.question !== "string") return null;
  const options = Array.isArray(data.options) ? data.options.filter((o): o is string => typeof o === "string") : [];
  return {
    id,
    ownerUid: String(data.ownerUid ?? ""),
    postId: String(data.postId ?? ""),
    type: data.type as BlockType,
    question: data.question,
    options,
    multiple: data.type === "choice" && data.multiple === true,
    open: data.open === true,
    // The server's REST reads give integers as strings
    answers: Number(data.answers) || 0,
  };
}

// ---------- tags in a post's code ----------

/** <div data-weat-block="…"></div> with any other attributes; group 1 is the id (or "new") */
export const BLOCK_TAG = /<div\b[^>]*?\sdata-weat-block\s*=\s*["']([^"']*)["'][^>]*>\s*<\/div>/gi;

/** The real block ids in the code, in order, without repeats */
export function blockIdsIn(source: string): string[] {
  return [...new Set([...source.matchAll(BLOCK_TAG)].map((m) => m[1]).filter(isBlockId))];
}

/** A block the AI wrote but the studio hasn't created yet: data-weat-block="new" */
export const PLACEHOLDER_ID = "new";

export type BlockDraft = Pick<Block, "type" | "question" | "options" | "multiple">;

/** What's wrong with a block before it's saved (the rules would refuse it), or null */
export function draftProblem(draft: BlockDraft): string | null {
  const question = draft.question.trim();
  if (!question) return "Write the question.";
  if (question.length > QUESTION_MAX) return `The question can be up to ${QUESTION_MAX} characters.`;
  if (draft.type === "question") return null;
  const options = draft.options.map((o) => o.trim());
  if (options.some((o) => !o)) return "Fill in or remove the empty option.";
  if (options.length < OPTIONS_MIN) return `Give at least ${OPTIONS_MIN} options.`;
  if (options.length > OPTIONS_MAX) return `Give at most ${OPTIONS_MAX} options.`;
  if (options.some((o) => o.length > OPTION_MAX)) return `Each option can be up to ${OPTION_MAX} characters.`;
  if (new Set(options.map((o) => o.toLowerCase())).size < options.length) return "Two options are the same.";
  return null;
}

/** Trimmed, and in the shape the rules accept (no options or multiple for a question) */
export function cleanDraft(draft: BlockDraft): BlockDraft {
  const question = draft.type === "question";
  return {
    type: draft.type,
    question: draft.question.trim(),
    options: question ? [] : draft.options.map((o) => o.trim()),
    multiple: draft.type === "choice" && draft.multiple,
  };
}

export const TYPE_LABELS: Record<BlockType, string> = {
  poll: "Poll",
  choice: "Multiple choice",
  question: "Question",
};

// ---------- on the reader page ----------

/** What a reader's page knows about a block: no owner, no count (results are B4) */
export type PublicBlock = Pick<Block, "id" | "type" | "question" | "options" | "multiple" | "open">;

/** The shadow-root slot a block's card fills: <slot name="weat-block-ID"> */
export const blockSlot = (id: string) => `weat-block-${id}`;

export const AGE_LABELS: Record<AgeGroup, string> = {
  "<25": "Under 25",
  "25-40": "25–40",
  "40-60": "40–60",
  "60+": "Over 60",
};
