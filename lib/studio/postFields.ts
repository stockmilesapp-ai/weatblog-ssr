// What a save writes besides the body: the card fields, the link and the size limits. Ported from
// the old app (features/posts/postFields.ts and customHtml.ts customHtmlFields). Browser only.

/** The rules' limit on a title */
export const TITLE_MAX = 150;
const EXCERPT_MAX = 200;
const WORDS_PER_MINUTE = 200;
/** The rules' limit on html + css + source together, so the body stays under Firestore's 1 MiB */
export const MAX_BODY_BYTES = 950_000;

export const bytes = (text: string) => new TextEncoder().encode(text).length;

export type CardFields = {
  excerpt: string;
  coverImageId: string | null;
  imageIds: string[];
  wordCount: number;
  readingMinutes: number;
};

function shorten(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** From the clean body: the first image is the cover, the description or first paragraph the excerpt */
export function cardFields(html: string, description: string | null): CardFields {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  const imageIds = [
    ...new Set(
      Array.from(body.querySelectorAll("img[data-image-id]")).map((img) => img.getAttribute("data-image-id")!),
    ),
  ];
  const text = (body.textContent ?? "").replace(/\s+/g, " ").trim();
  const wordCount = text ? text.split(" ").length : 0;
  const firstP = body.querySelector("p")?.textContent?.replace(/\s+/g, " ").trim() ?? "";

  return {
    excerpt: shorten(description || firstP, EXCERPT_MAX),
    coverImageId: imageIds[0] ?? null,
    imageIds,
    wordCount,
    readingMinutes: Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE)),
  };
}

/**
 * The post's link: "My First Post!" → "my-first-post-ab12cd". The end of the post id keeps two posts
 * with the same title apart. English letters only: Telugu letters make the URL very long.
 */
export function makeSlug(title: string, postId: string) {
  const base = title
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
  const suffix = postId.slice(0, 6).toLowerCase();
  return base ? `${base}-${suffix}` : `post-${suffix}`;
}

// ---------- tags and category (ported from the old app's postFields.ts) ----------

export const MAX_TAGS = 5;
const TAG_MAX_LENGTH = 30;

/** "Personal Finance, RBI " → "personal-finance" (lowercase a-z 0-9 -) */
export function toTag(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, TAG_MAX_LENGTH);
}

/** One category per post, written like a tag ("Farming " → "farming"); under 2 letters is none */
export function toCategory(raw: string | null | undefined) {
  const name = toTag(raw ?? "");
  return name.length >= 2 ? name : null;
}

/** No duplicates or one-letter tags, at most five */
export function normalizeTags(raw: string[]) {
  return [...new Set(raw.map(toTag).filter((t) => t.length >= 2))].slice(0, MAX_TAGS);
}
