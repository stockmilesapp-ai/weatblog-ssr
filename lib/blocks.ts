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
