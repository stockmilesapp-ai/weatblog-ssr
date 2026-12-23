// Rules tests for the interactive blocks, against the Firestore emulator only.
//
//   npm run test:rules        (starts its own emulator, runs this, stops it)
//
// It uses its own project id, loads the current firestore.rules into it and clears only that
// project's data, so the studio seed (demo-weatblog) is never touched. Requests carry unsigned
// test tokens, which only the emulator accepts. No packages: plain fetch.
import { readFile } from "node:fs/promises";

const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "";
if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(HOST)) {
  console.error("test-rules: FIRESTORE_EMULATOR_HOST must point at a local emulator.");
  process.exit(1);
}
const PROJECT = "demo-weatblog-rules";
const ROOT = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
const NAME = `projects/${PROJECT}/databases/(default)/documents`;

// ---------- emulator setup ----------

// RULES_FILE: test another copy (used to check that the tests catch a broken rule)
const rules = await readFile(process.env.RULES_FILE ?? new URL("../firestore.rules", import.meta.url), "utf8");
const load = await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, {
  method: "PUT",
  body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content: rules }] } }),
});
if (!load.ok) {
  console.error("test-rules: the emulator refused firestore.rules:\n", await load.text());
  process.exit(1);
}
await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });

// ---------- tokens ----------

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function token(uid, { anonymous = false, name = null, picture = null } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    auth_time: now,
    iat: now,
    exp: now + 3600,
    sub: uid,
    user_id: uid,
    firebase: { sign_in_provider: anonymous ? "anonymous" : "google.com", identities: {} },
    ...(name ? { name } : {}),
    ...(picture ? { picture } : {}),
  };
  return `${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.`;
}

const OWNER = "owner"; // the emulator's admin: skips the rules, for setting up only
const as = {
  writer: token("writer", { name: "Test Writer" }),
  other: token("otherWriter", { name: "Other Writer" }),
  pending: token("pendingWriter", { name: "Pending Writer" }),
  reader: token("reader", { name: "Rani Reader", picture: "https://example.com/rani.jpg" }),
  reader2: token("reader2", { name: "Ravi Reader" }),
  blocked: token("blockedUser", { name: "Blocked User" }),
  anon: token("anonReader", { anonymous: true }),
  anon2: token("anonReader2", { anonymous: true }),
  admin: token("siteAdmin", { name: "Site Admin" }),
  none: null,
};

// ---------- REST helpers ----------

const encode = (value) => {
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (Buffer.isBuffer(value)) return { bytesValue: value.toString("base64") };
  if (typeof value === "object") return { mapValue: { fields: fields(value) } };
  return { stringValue: String(value) };
};
const fields = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));
const headers = (t) => ({ "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) });

const now = (...paths) => paths.map((fieldPath) => ({ fieldPath, setToServerValue: "REQUEST_TIME" }));

/** A whole document, with the given fields set to the server's time */
const set = (path, data, times = []) => ({
  update: { name: `${NAME}/${path}`, fields: fields(data) },
  updateTransforms: now(...times),
});
/** Only some fields, on an existing document */
const patch = (path, data, times = []) => ({
  update: { name: `${NAME}/${path}`, fields: fields(data) },
  updateMask: { fieldPaths: [...Object.keys(data)] },
  updateTransforms: now(...times),
  currentDocument: { exists: true },
});
const create = (path, data, times = []) => ({ ...set(path, data, times), currentDocument: { exists: false } });
const del = (path) => ({ delete: `${NAME}/${path}` });
/** answers += by, as the app does it (increment) */
const count = (blockId, by) => ({
  update: { name: `${NAME}/blocks/${blockId}`, fields: {} },
  updateMask: { fieldPaths: [] },
  updateTransforms: [{ fieldPath: "answers", increment: { integerValue: String(by) } }],
  currentDocument: { exists: true },
});

/**
 * true: allowed. false: refused by the rules (PERMISSION_DENIED). Anything else (a malformed
 * request, a missing document) throws, so a broken test can't pass as "refused".
 */
async function outcome(res) {
  if (res.ok) return true;
  const body = await res.text();
  if (res.status === 403 && body.includes("PERMISSION_DENIED")) return false;
  throw new Error(`unexpected ${res.status}: ${body.slice(0, 300)}`);
}
async function commit(t, writes) {
  return outcome(await fetch(`${ROOT}:commit`, { method: "POST", headers: headers(t), body: JSON.stringify({ writes }) }));
}
async function read(t, path) {
  return outcome(await fetch(`${ROOT}/${path}`, { headers: headers(t) }));
}
/** Lists a block's responses, optionally only the ones not hidden */
async function list(t, blockId, sub = "responses", { visibleOnly = false } = {}) {
  const structuredQuery = {
    from: [{ collectionId: sub }],
    ...(visibleOnly
      ? { where: { fieldFilter: { field: { fieldPath: "hidden" }, op: "EQUAL", value: { booleanValue: false } } } }
      : {}),
  };
  const res = await fetch(`${ROOT}/blocks/${blockId}:runQuery`, {
    method: "POST",
    headers: headers(t),
    body: JSON.stringify({ structuredQuery }),
  });
  if (!res.ok) return outcome(res);
  const rows = await res.json();
  const error = rows.find((row) => row.error)?.error;
  if (!error) return true;
  if (error.status === "PERMISSION_DENIED") return false;
  throw new Error(`unexpected query error: ${JSON.stringify(error).slice(0, 300)}`);
}

let passed = 0;
const failed = [];
async function expect(allowed, label, attempt) {
  try {
    const ok = await attempt;
    if (ok === allowed) passed++;
    else failed.push(`${allowed ? "should be allowed" : "should be refused"}: ${label}`);
  } catch (error) {
    failed.push(`broken test: ${label} (${error.message})`);
  }
}
const allow = (label, attempt) => expect(true, label, attempt);
const refuse = (label, attempt) => expect(false, label, attempt);

// ---------- data the rules read (written as the admin) ----------

const PUB = "publishedpost0000001";
const DRAFT = "draftpost00000000001";
const OTHERS = "otherspost0000000001";
const NEWPOST = "newpost0000000000001"; // not saved yet

await commit(OWNER, [
  set("users/writer", { role: "writer", status: "active" }),
  set("users/otherWriter", { role: "writer", status: "active" }),
  set("users/pendingWriter", { role: "writer", status: "pending" }),
  set("users/reader", { role: "reader", status: "active" }),
  set("users/reader2", { role: "reader", status: "active" }),
  set("users/blockedUser", { role: "reader", status: "blocked" }),
  set("users/siteAdmin", { role: "platform_admin", status: "active" }),
  set(`posts/${PUB}`, { ownerUid: "writer", status: "published" }),
  set(`posts/${DRAFT}`, { ownerUid: "writer", status: "draft" }),
  set(`posts/${OTHERS}`, { ownerUid: "otherWriter", status: "published" }),
]);

const block = (postId, type, options, extra = {}) => ({
  ownerUid: "writer",
  postId,
  type,
  question: "Which crop this season?",
  options,
  multiple: false,
  open: true,
  answers: 0,
  ...extra,
});
const POLL = "pollblock00000000001";
const CHOICE = "choiceblock000000001";
const QUESTION = "questionblock0000001";
const DRAFTBLOCK = "draftblock0000000001";
const NEWBLOCK = "newblock000000000001";

// ---------- blocks ----------

await allow("a writer creates a poll on their published post",
  commit(as.writer, [create(`blocks/${POLL}`, block(PUB, "poll", ["Paddy", "Cotton"]), ["createdAt", "updatedAt"])]));
await allow("a writer creates a multiple choice block",
  commit(as.writer, [create(`blocks/${CHOICE}`, block(PUB, "choice", ["Neem", "Cow dung", "Compost"], { multiple: true }), ["createdAt", "updatedAt"])]));
await allow("a writer creates a question block",
  commit(as.writer, [create(`blocks/${QUESTION}`, block(PUB, "question", []), ["createdAt", "updatedAt"])]));
await allow("a writer creates a block on their draft post",
  commit(as.writer, [create(`blocks/${DRAFTBLOCK}`, block(DRAFT, "poll", ["Yes", "No"]), ["createdAt", "updatedAt"])]));
await allow("a writer creates a block for a post not saved yet",
  commit(as.writer, [create(`blocks/${NEWBLOCK}`, block(NEWPOST, "poll", ["Yes", "No"]), ["createdAt", "updatedAt"])]));
await refuse("a reader creates a block",
  commit(as.reader, [create("blocks/readerblock000000001", { ...block(PUB, "poll", ["A", "B"]), ownerUid: "reader" }, ["createdAt", "updatedAt"])]));
await refuse("a pending writer creates a block",
  commit(as.pending, [create("blocks/pendingblock00000001", { ...block(NEWPOST, "poll", ["A", "B"]), ownerUid: "pendingWriter" }, ["createdAt", "updatedAt"])]));
await refuse("a writer creates a block on another writer's post",
  commit(as.writer, [create("blocks/stealblock0000000001", block(OTHERS, "poll", ["A", "B"]), ["createdAt", "updatedAt"])]));
await refuse("a poll allows several choices",
  commit(as.writer, [create("blocks/badblock000000000001", block(PUB, "poll", ["A", "B"], { multiple: true }), ["createdAt", "updatedAt"])]));
await refuse("a poll has one option",
  commit(as.writer, [create("blocks/badblock000000000002", block(PUB, "poll", ["A"]), ["createdAt", "updatedAt"])]));
await refuse("a block starts with answers already counted",
  commit(as.writer, [create("blocks/badblock000000000003", block(PUB, "poll", ["A", "B"], { answers: 5 }), ["createdAt", "updatedAt"])]));

await allow("anyone reads a published post's block", read(as.none, `blocks/${POLL}`));
await refuse("a signed-out visitor reads a draft post's block", read(as.none, `blocks/${DRAFTBLOCK}`));
await allow("the owner reads their draft post's block", read(as.writer, `blocks/${DRAFTBLOCK}`));

// ---------- answering ----------

const answer = (data) => ({ anonymous: false, name: null, photo: null, choices: [], text: null, hidden: false, ...data });
const rani = { name: "Rani Reader", photo: "https://example.com/rani.jpg" };

await refuse("an answer without moving the count",
  commit(as.reader, [create(`blocks/${POLL}/responses/reader`, answer({ ...rani, choices: ["Paddy"] }), ["createdAt"])]));
await refuse("an answer that moves the count by two",
  commit(as.reader, [create(`blocks/${POLL}/responses/reader`, answer({ ...rani, choices: ["Paddy"] }), ["createdAt"]), count(POLL, 2)]));
await refuse("an answer with someone else's name",
  commit(as.reader2, [create(`blocks/${POLL}/responses/reader2`, answer({ name: "Rani Reader", choices: ["Paddy"] }), ["createdAt"]), count(POLL, 1)]));
await refuse("an answer in someone else's place",
  commit(as.reader, [create(`blocks/${POLL}/responses/reader2`, answer({ ...rani, choices: ["Paddy"] }), ["createdAt"]), count(POLL, 1)]));
await refuse("a choice that isn't one of the options",
  commit(as.reader, [create(`blocks/${POLL}/responses/reader`, answer({ ...rani, choices: ["Wheat"] }), ["createdAt"]), count(POLL, 1)]));
await refuse("two choices on a poll",
  commit(as.reader, [create(`blocks/${POLL}/responses/reader`, answer({ ...rani, choices: ["Paddy", "Cotton"] }), ["createdAt"]), count(POLL, 1)]));
await allow("a Google reader answers the poll",
  commit(as.reader, [create(`blocks/${POLL}/responses/reader`, answer({ ...rani, choices: ["Paddy"] }), ["createdAt"]), count(POLL, 1)]));
await refuse("the same reader answers again",
  commit(as.reader, [set(`blocks/${POLL}/responses/reader`, answer({ ...rani, choices: ["Cotton"] }), ["createdAt"]), count(POLL, 1)]));
await refuse("an anonymous reader answers with a name",
  commit(as.anon, [create(`blocks/${POLL}/responses/anonReader`, answer({ anonymous: false, name: "Someone", choices: ["Cotton"] }), ["createdAt"]), count(POLL, 1)]));
await allow("an anonymous reader answers the poll",
  commit(as.anon, [create(`blocks/${POLL}/responses/anonReader`, answer({ anonymous: true, choices: ["Cotton"] }), ["createdAt"]), count(POLL, 1)]));
await allow("two choices on a multiple choice block",
  commit(as.reader, [create(`blocks/${CHOICE}/responses/reader`, answer({ ...rani, choices: ["Neem", "Compost"] }), ["createdAt"]), count(CHOICE, 1)]));
await refuse("the same choice twice",
  commit(as.anon, [create(`blocks/${CHOICE}/responses/anonReader`, answer({ anonymous: true, choices: ["Neem", "Neem"] }), ["createdAt"]), count(CHOICE, 1)]));
await allow("a written answer to a question",
  commit(as.reader, [create(`blocks/${QUESTION}/responses/reader`, answer({ ...rani, text: "Paddy, after the first rain." }), ["createdAt"]), count(QUESTION, 1)]));
await refuse("a written answer over 280 characters",
  commit(as.anon, [create(`blocks/${QUESTION}/responses/anonReader`, answer({ anonymous: true, text: "x".repeat(281) }), ["createdAt"]), count(QUESTION, 1)]));
await refuse("answering a block on a draft post",
  commit(as.reader, [create(`blocks/${DRAFTBLOCK}/responses/reader`, answer({ ...rani, choices: ["Yes"] }), ["createdAt"]), count(DRAFTBLOCK, 1)]));
await refuse("a blocked account answers",
  commit(as.blocked, [create(`blocks/${POLL}/responses/blockedUser`, answer({ name: "Blocked User", choices: ["Paddy"] }), ["createdAt"]), count(POLL, 1)]));

// ---------- reading answers ----------

await refuse("a reader who hasn't answered lists the answers", list(as.reader2, POLL, "responses", { visibleOnly: true }));
await refuse("a signed-out visitor lists an open block's answers", list(as.none, POLL, "responses", { visibleOnly: true }));
await allow("a reader who answered lists the answers", list(as.reader, POLL, "responses", { visibleOnly: true }));
await refuse("a reader who answered lists hidden answers too", list(as.reader, POLL, "responses"));
await allow("the owner lists every answer", list(as.writer, POLL, "responses"));

await refuse("a reader hides someone's answer", commit(as.reader, [patch(`blocks/${POLL}/responses/anonReader`, { hidden: true })]));
await refuse("the owner changes an answer's choice", commit(as.writer, [patch(`blocks/${POLL}/responses/anonReader`, { choices: ["Paddy"] })]));
await allow("the owner hides an answer", commit(as.writer, [patch(`blocks/${POLL}/responses/anonReader`, { hidden: true })]));
await refuse("another reader reads the hidden answer", read(as.reader, `blocks/${POLL}/responses/anonReader`));
await allow("the person who wrote it still reads their hidden answer", read(as.anon, `blocks/${POLL}/responses/anonReader`));

// ---------- the owner changing a block ----------

await refuse("the owner changes the options after answers",
  commit(as.writer, [patch(`blocks/${POLL}`, { options: ["Paddy", "Maize"] }, ["updatedAt"])]));
await refuse("a reader closes the block", commit(as.reader, [patch(`blocks/${POLL}`, { open: false }, ["updatedAt"])]));
await refuse("the owner raises the count", commit(as.writer, [patch(`blocks/${POLL}`, { answers: 9 }, ["updatedAt"])]));
await allow("the owner changes the question before any answers",
  commit(as.writer, [patch(`blocks/${NEWBLOCK}`, { question: "Rain this week?", options: ["Yes", "No", "Not sure"] }, ["updatedAt"])]));
await allow("the owner closes the block", commit(as.writer, [patch(`blocks/${POLL}`, { open: false }, ["updatedAt"])]));
await refuse("answering a closed block",
  commit(as.reader2, [create(`blocks/${POLL}/responses/reader2`, answer({ name: "Ravi Reader", choices: ["Paddy"] }), ["createdAt"]), count(POLL, 1)]));
await allow("a signed-out visitor lists a closed block's answers", list(as.none, POLL, "responses", { visibleOnly: true }));

// ---------- age groups ----------

await allow("a reader gives their age group with an answer",
  commit(as.reader, [create(`blocks/${CHOICE}/demographics/reader`, { ageGroup: "25-40" }, ["createdAt"])]));
await refuse("an age group that isn't one of the four",
  commit(as.reader, [create(`blocks/${QUESTION}/demographics/reader`, { ageGroup: "33" }, ["createdAt"])]));
await refuse("an age group without an answer",
  commit(as.anon2, [create(`blocks/${CHOICE}/demographics/anonReader2`, { ageGroup: "<25" }, ["createdAt"])]));
await refuse("another reader reads the age groups", list(as.reader2, CHOICE, "demographics"));
await refuse("the reader reads the age groups", list(as.reader, CHOICE, "demographics"));
await allow("the owner reads the age groups", list(as.writer, CHOICE, "demographics"));

// ---------- removing an answer ----------

await refuse("a reader removes someone else's answer",
  commit(as.reader2, [del(`blocks/${CHOICE}/responses/reader`), count(CHOICE, -1)]));
await refuse("a reader removes their answer without lowering the count",
  commit(as.reader, [del(`blocks/${CHOICE}/responses/reader`)]));
await allow("a reader removes their answer and age group",
  commit(as.reader, [del(`blocks/${CHOICE}/responses/reader`), del(`blocks/${CHOICE}/demographics/reader`), count(CHOICE, -1)]));
await allow("after removing it, the reader can answer again",
  commit(as.reader, [create(`blocks/${CHOICE}/responses/reader`, answer({ ...rani, choices: ["Neem"] }), ["createdAt"]), count(CHOICE, 1)]));

// ---------- deleting a block ----------

await refuse("another writer deletes the block", commit(as.other, [del(`blocks/${QUESTION}`)]));
await allow("the owner deletes a block's answers and then the block",
  commit(as.writer, [del(`blocks/${QUESTION}/responses/reader`), del(`blocks/${QUESTION}`)]));

// ---------- likes ----------

/** postStats likes += by, as the app does it (increment; makes the document on the first like) */
const likeCount = (postId, by) => ({
  update: { name: `${NAME}/postStats/${postId}`, fields: {} },
  updateMask: { fieldPaths: [] },
  updateTransforms: [{ fieldPath: "likes", increment: { integerValue: String(by) } }],
});
const like = (postId, uid) => create(`posts/${postId}/likes/${uid}`, {}, ["createdAt"]);

await refuse("a signed-out visitor likes a post", commit(as.none, [like(PUB, "nobody"), likeCount(PUB, 1)]));
await refuse("a reader likes without raising the total", commit(as.anon, [like(PUB, "anonReader")]));
await refuse("a reader likes and raises the total by two", commit(as.anon, [like(PUB, "anonReader"), likeCount(PUB, 2)]));
await refuse("a reader likes as someone else", commit(as.anon, [like(PUB, "reader"), likeCount(PUB, 1)]));
await refuse("a like with extra fields",
  commit(as.anon, [create(`posts/${PUB}/likes/anonReader`, { name: "Me" }, ["createdAt"]), likeCount(PUB, 1)]));
await refuse("a reader likes a draft", commit(as.reader, [like(DRAFT, "reader"), likeCount(DRAFT, 1)]));
await refuse("a blocked account likes a post", commit(as.blocked, [like(PUB, "blockedUser"), likeCount(PUB, 1)]));
await refuse("a reader starts the total at 5",
  commit(as.anon, [like(PUB, "anonReader"), set(`postStats/${PUB}`, { likes: 5 })]));
await allow("an anonymous reader likes a post (the first like makes the total)",
  commit(as.anon, [like(PUB, "anonReader"), likeCount(PUB, 1)]));
await refuse("the same reader likes again",
  commit(as.anon, [set(`posts/${PUB}/likes/anonReader`, {}, ["createdAt"]), likeCount(PUB, 1)]));
await allow("a Google reader likes the post too", commit(as.reader, [like(PUB, "reader"), likeCount(PUB, 1)]));
await refuse("a reader raises the total without a like", commit(as.anon2, [likeCount(PUB, 1)]));
await refuse("a reader sets the total", commit(as.reader, [patch(`postStats/${PUB}`, { likes: 99 })]));
await refuse("a reader adds another field to the total", commit(as.reader, [patch(`postStats/${PUB}`, { views: 9 })]));
await allow("a signed-out visitor reads the total", read(as.none, `postStats/${PUB}`));
await allow("a reader reads their own like", read(as.reader, `posts/${PUB}/likes/reader`));
await refuse("a reader reads someone else's like", read(as.reader2, `posts/${PUB}/likes/reader`));
await refuse("a signed-out visitor reads a like", read(as.none, `posts/${PUB}/likes/reader`));
await refuse("a reader takes back someone else's like", commit(as.reader2, [del(`posts/${PUB}/likes/reader`), likeCount(PUB, -1)]));
await refuse("a reader takes back a like without lowering the total", commit(as.anon, [del(`posts/${PUB}/likes/anonReader`)]));
await allow("a reader takes back their like", commit(as.anon, [del(`posts/${PUB}/likes/anonReader`), likeCount(PUB, -1)]));
await refuse("a reader lowers the total without taking back a like", commit(as.anon, [likeCount(PUB, -1)]));
await allow("after taking it back, the reader can like again", commit(as.anon, [like(PUB, "anonReader"), likeCount(PUB, 1)]));
await refuse("a reader deletes the total", commit(as.reader, [del(`postStats/${PUB}`)]));
await refuse("the writer sets their own post's total", commit(as.writer, [set(`postStats/${PUB}`, { likes: 50 })]));


// ---------- post body: posts/{postId}/body/main ----------

const body = (extra = {}) => ({ html: "<p>Hi</p>", css: "", source: "<p>Hi</p>", ...extra });
const bodyPath = (postId) => `posts/${postId}/body/main`;

await allow("a writer saves their post's body",
  commit(as.writer, [set(bodyPath(PUB), body(), ["updatedAt"])]));
await allow("a writer saves their post's body with a snapshot",
  commit(as.writer, [set(bodyPath(PUB), body({ snapshot: "<h1>Day 1</h1><p>Text the script made</p>" }), ["updatedAt"])]));
await allow("a snapshot of 400,000 characters",
  commit(as.writer, [set(bodyPath(PUB), body({ snapshot: "x".repeat(400000) }), ["updatedAt"])]));
await refuse("a snapshot over 400,000 characters",
  commit(as.writer, [set(bodyPath(PUB), body({ snapshot: "x".repeat(400001) }), ["updatedAt"])]));
await refuse("a snapshot that isn't text",
  commit(as.writer, [set(bodyPath(PUB), body({ snapshot: 5 }), ["updatedAt"])]));
await refuse("html, css, source and snapshot together over 950,000 characters",
  commit(as.writer, [set(bodyPath(PUB), body({ html: "x".repeat(600000), snapshot: "x".repeat(360000) }), ["updatedAt"])]));
await refuse("another writer saves a snapshot on someone else's post",
  commit(as.other, [set(bodyPath(PUB), body({ snapshot: "<p>Not mine</p>" }), ["updatedAt"])]));
await refuse("a body with an unknown field",
  commit(as.writer, [set(bodyPath(PUB), body({ extra: "no" }), ["updatedAt"])]));
await allow("a signed-out visitor reads a published post's body (snapshot too)", read(as.none, bodyPath(PUB)));

// ---------- comments: one document per post (or journal), {base}/comments/main ----------
// Written as the app writes them: a merge that adds items.<id> (its "at" set by the server) and
// names it in lastId, or one that removes items.<id>.

const commentsOf = (base) => `${base}/comments/main`;
const say = (t, extra = {}) => ({ uid: "reader", name: "Rani Reader", photo: "https://example.com/rani.jpg", handle: null, html: "<p>Good crop.</p>", ...extra });
const ravi = (extra = {}) => ({ uid: "reader2", name: "Ravi Reader", photo: null, handle: null, html: "<p>Which seed?</p>", ...extra });
let commentNo = 1;
const nextComment = () => `cmt${String(commentNo++).padStart(9, "0")}`;
const addComment = (t, base, item, id = nextComment(), times = [`items.${id}.at`, "updatedAt"]) =>
  commit(t, [{
    update: { name: `${NAME}/${commentsOf(base)}`, fields: fields({ items: { [id]: item }, lastId: id }) },
    updateMask: { fieldPaths: [`items.${id}`, "lastId", "updatedAt"] },
    updateTransforms: now(...times),
  }]);
const removeComment = (t, base, id) =>
  commit(t, [{
    update: { name: `${NAME}/${commentsOf(base)}`, fields: fields({ lastId: id }) },
    updateMask: { fieldPaths: [`items.${id}`, "lastId", "updatedAt"] },
    updateTransforms: now("updatedAt"),
    currentDocument: { exists: true },
  }]);
const fifty = (base) => set(commentsOf(base), {
  items: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`full${String(i).padStart(8, "0")}`, { ...say(), at: "2026-01-01" }])),
  lastId: "full00000049",
  updatedAt: "2026-01-01",
});

/** Who may comment, edit and delete: the same for a post and a journal. base: the document commented on. */
async function commentRules(base, kind, ownerToken) {
  const RANI = `rani${kind}0001`;
  await allow(`a reader writes the first comment on a ${kind}`, addComment(as.reader, base, say(), RANI));
  await allow(`another reader adds a comment on a ${kind}`, addComment(as.reader2, base, ravi()));
  await allow(`a signed-out visitor reads a ${kind}'s comments`, read(as.none, commentsOf(base)));
  await refuse(`a comment under someone else's uid (${kind})`, addComment(as.reader2, base, ravi({ uid: "reader" })));
  await refuse(`a comment with someone else's name (${kind})`, addComment(as.reader2, base, ravi({ name: "Rani Reader" })));
  await refuse(`a comment with a photo not from the sign-in (${kind})`, addComment(as.reader2, base, ravi({ photo: "https://example.com/x.jpg" })));
  await refuse(`a comment claiming a writer's handle (${kind})`, addComment(as.reader2, base, ravi({ handle: "veera" })));
  await refuse(`an empty comment (${kind})`, addComment(as.reader2, base, ravi({ html: "" })));
  await refuse(`a comment over 3,000 characters of HTML (${kind})`, addComment(as.reader2, base, ravi({ html: "x".repeat(3001) })));
  await allow(`a comment of 3,000 characters of HTML (${kind})`, addComment(as.reader2, base, ravi({ html: "x".repeat(3000) })));
  await refuse(`a comment with an unknown field (${kind})`, addComment(as.reader2, base, ravi({ likes: 9 })));
  await refuse(`a comment's time set by the browser (${kind})`,
    addComment(as.reader2, base, ravi({ at: "2026-01-01" }), nextComment(), ["updatedAt"]));
  await refuse(`a blocked account comments (${kind})`, addComment(as.blocked, base, { ...ravi(), uid: "blockedUser", name: "Blocked User" }));
  await refuse(`an anonymous session comments (${kind})`, addComment(as.anon, base, { ...ravi(), uid: "anonReader", name: null }));
  await refuse(`a signed-out visitor comments (${kind})`, addComment(as.none, base, ravi()));
  // Two at once: the rules check one comment per write
  const two = nextComment(), three = nextComment();
  await refuse(`two comments in one write (${kind})`, commit(as.reader2, [{
    update: { name: `${NAME}/${commentsOf(base)}`, fields: fields({ items: { [two]: ravi(), [three]: ravi() }, lastId: two }) },
    updateMask: { fieldPaths: [`items.${two}`, `items.${three}`, "lastId", "updatedAt"] },
    updateTransforms: now(`items.${two}.at`, `items.${three}.at`, "updatedAt"),
  }]));
  await refuse(`a reader edits their comment (${kind})`, commit(as.reader, [{
    update: { name: `${NAME}/${commentsOf(base)}`, fields: fields({ items: { [RANI]: { ...say({ html: "<p>Edited</p>" }) } }, lastId: RANI }) },
    updateMask: { fieldPaths: [`items.${RANI}`, "lastId", "updatedAt"] },
    updateTransforms: now(`items.${RANI}.at`, "updatedAt"),
  }]));
  const ravis = nextComment();
  await addComment(as.reader2, base, ravi(), ravis);
  const sneaky = nextComment();
  await refuse(`adding a comment while changing someone else's (${kind})`, commit(as.reader, [{
    update: { name: `${NAME}/${commentsOf(base)}`, fields: fields({ items: { [sneaky]: say(), [ravis]: { ...ravi({ html: "<p>Changed</p>" }) } }, lastId: sneaky }) },
    updateMask: { fieldPaths: [`items.${sneaky}`, `items.${ravis}.html`, "lastId", "updatedAt"] },
    updateTransforms: now(`items.${sneaky}.at`, "updatedAt"),
  }]));
  await refuse(`a reader deletes someone else's comment (${kind})`, removeComment(as.reader, base, ravis));
  await allow(`a reader deletes their own comment (${kind})`, removeComment(as.reader, base, RANI));
  await allow(`the ${kind}'s owner deletes any comment`, removeComment(ownerToken, base, ravis));
  const another = nextComment();
  await addComment(as.reader2, base, ravi(), another);
  await allow(`the site admin deletes any comment (${kind})`, removeComment(as.admin, base, another));
  await commit(OWNER, [fifty(base)]);
  await refuse(`a 51st comment (${kind})`, addComment(as.reader, base, say()));
  await refuse(`a reader deletes the whole comments document (${kind})`, commit(as.reader, [del(commentsOf(base))]));
}

const COMMENTED = "commentedpost0000001";
const CLOSED = "closedpost0000000001";
await commit(OWNER, [
  set(`posts/${COMMENTED}`, { ownerUid: "writer", status: "published" }),
  set(`posts/${CLOSED}`, { ownerUid: "writer", status: "published", commentsClosed: true }),
]);
await commentRules(`posts/${COMMENTED}`, "post", as.writer);
await refuse("a comment on a draft", addComment(as.reader, `posts/${DRAFT}`, say()));
await refuse("a comment on a post with comments closed", addComment(as.reader, `posts/${CLOSED}`, say()));
await commit(OWNER, [set(commentsOf(`posts/${DRAFT}`), { items: {}, lastId: "", updatedAt: "2026-01-01" })]);
await refuse("a signed-out visitor reads a draft's comments", read(as.none, commentsOf(`posts/${DRAFT}`)));
await allow("the writer reads their draft's comments", read(as.writer, commentsOf(`posts/${DRAFT}`)));
await allow("the post's writer deletes the comments with the post", commit(as.writer, [del(commentsOf(`posts/${COMMENTED}`))]));

// ---------- crop journals: cropJournals/{id} and private/location ----------

const JOURNAL = "cropjournal000000001";
const journalPath = (id) => `cropJournals/${id}`;
const locationPath = (id) => `cropJournals/${id}/private/location`;
// Rani's journal, as the app will save it (name and photo from her sign-in token)
const journal = (extra = {}) => ({
  ownerUid: "reader",
  ownerName: "Rani Reader",
  ownerPhoto: "https://example.com/rani.jpg",
  crop: "Paddy",
  variety: "BPT 5204",
  acres: 6,
  startedOn: "2026-06-15",
  harvestOn: "2026-10-30",
  village: "Kothapalli",
  district: "Guntur",
  notes: "Black soil, borewell water.",
  status: "growing",
  ...extra,
});
const newJournal = (t, id, data, times = ["createdAt", "updatedAt"]) => commit(t, [create(journalPath(id), data, times)]);
const at = (n) => `cropjournal0000000${String(n).padStart(2, "0")}`; // a fresh id per attempt
let tries = 10;
const tryJournal = (t, extra) => newJournal(t, at(tries++), journal(extra));
const location = (extra = {}) => ({ lat: 16.3067, lng: 80.4365, accuracy: 20, ...extra });

/** Lists every journal, as the We Farm At page will */
async function listJournals(t) {
  const res = await fetch(`${ROOT}:runQuery`, {
    method: "POST",
    headers: headers(t),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "cropJournals" }] } }),
  });
  if (!res.ok) return outcome(res);
  const error = (await res.json()).find((row) => row.error)?.error;
  if (!error) return true;
  if (error.status === "PERMISSION_DENIED") return false;
  throw new Error(`unexpected query error: ${JSON.stringify(error).slice(0, 300)}`);
}

// Who may start one
await allow("a reader starts a crop journal, with the exact location in the same save",
  commit(as.reader, [
    create(journalPath(JOURNAL), journal(), ["createdAt", "updatedAt"]),
    create(locationPath(JOURNAL), location(), ["savedAt"]),
  ]));
await allow("a pending writer starts one (no photo)",
  tryJournal(as.pending, { ownerUid: "pendingWriter", ownerName: "Pending Writer", ownerPhoto: null }));
await refuse("a signed-out visitor starts one", tryJournal(as.none, {}));
await refuse("an anonymous session starts one",
  tryJournal(as.anon, { ownerUid: "anonReader", ownerName: null, ownerPhoto: null }));
await refuse("a blocked account starts one",
  tryJournal(as.blocked, { ownerUid: "blockedUser", ownerName: "Blocked User", ownerPhoto: null }));
await refuse("a journal saved under someone else's id", tryJournal(as.reader2, {}));
await refuse("a journal with a made-up name", tryJournal(as.reader, { ownerName: "Someone Famous" }));
await refuse("a journal with a made-up photo", tryJournal(as.reader, { ownerPhoto: "https://example.com/fake.jpg" }));
await refuse("a journal whose id isn't an auto-ID", newJournal(as.reader, "short-id", journal()));

// What it may hold
await allow("2.5 acres", tryJournal(as.reader, { acres: 2.5 }));
await allow("an empty variety and no notes", tryJournal(as.reader, { variety: "", notes: "" }));
await refuse("0 acres", tryJournal(as.reader, { acres: 0 }));
await refuse("negative acres", tryJournal(as.reader, { acres: -3 }));
await refuse("over 1,000 acres", tryJournal(as.reader, { acres: 1001 }));
await refuse("acres written as text", tryJournal(as.reader, { acres: "6" }));
await refuse("a harvest before the start", tryJournal(as.reader, { harvestOn: "2026-06-01" }));
await refuse("a date in another format", tryJournal(as.reader, { startedOn: "15-06-2026" }));
await refuse("a month 13", tryJournal(as.reader, { harvestOn: "2026-13-01" }));
await refuse("no crop name", tryJournal(as.reader, { crop: "" }));
await refuse("a crop name over 60 characters", tryJournal(as.reader, { crop: "x".repeat(61) }));
await refuse("no village", tryJournal(as.reader, { village: "" }));
await refuse("notes over 2,000 characters", tryJournal(as.reader, { notes: "x".repeat(2001) }));
await refuse("an unknown status", tryJournal(as.reader, { status: "sold" }));
await refuse("an unknown field", tryJournal(as.reader, { phone: "12345" }));
await refuse("a missing field", (() => {
  const { notes, ...rest } = journal();
  void notes;
  return newJournal(as.reader, at(tries++), rest);
})());
await refuse("a createdAt set by the browser", newJournal(as.reader, at(tries++), journal({ createdAt: "2026-01-01" }), ["updatedAt"]));

// Reading
await allow("a signed-out visitor reads a journal", read(as.none, journalPath(JOURNAL)));
await allow("a signed-out visitor lists the journals", listJournals(as.none));
await allow("the owner reads the exact location", read(as.reader, locationPath(JOURNAL)));
await refuse("a signed-out visitor reads the exact location", read(as.none, locationPath(JOURNAL)));
await refuse("another reader reads the exact location", read(as.reader2, locationPath(JOURNAL)));

// Changing it
await allow("the owner changes the acres",
  commit(as.reader, [patch(journalPath(JOURNAL), { acres: 6.5 }, ["updatedAt"])]));
await allow("the owner marks it harvested",
  commit(as.reader, [patch(journalPath(JOURNAL), { status: "harvested" }, ["updatedAt"])]));
await refuse("another reader changes it",
  commit(as.reader2, [patch(journalPath(JOURNAL), { acres: 1 }, ["updatedAt"])]));
await refuse("another reader takes it over by naming themselves the owner",
  commit(as.reader2, [patch(journalPath(JOURNAL), { ownerUid: "reader2", ownerName: "Ravi Reader", ownerPhoto: null }, ["updatedAt"])]));
await refuse("a signed-out visitor changes it",
  commit(as.none, [patch(journalPath(JOURNAL), { acres: 1 }, ["updatedAt"])]));
await refuse("the owner gives it to someone else",
  commit(as.reader, [patch(journalPath(JOURNAL), { ownerUid: "reader2" }, ["updatedAt"])]));
await refuse("the owner changes when it was created",
  commit(as.reader, [patch(journalPath(JOURNAL), { acres: 6 }, ["createdAt", "updatedAt"])]));
await refuse("the owner breaks a field while editing",
  commit(as.reader, [patch(journalPath(JOURNAL), { acres: 0 }, ["updatedAt"])]));
await allow("the owner moves the exact location",
  commit(as.reader, [set(locationPath(JOURNAL), location({ lat: 16.31 }), ["savedAt"])]));
await refuse("another reader saves a location on it",
  commit(as.reader2, [set(locationPath(JOURNAL), location(), ["savedAt"])]));
await refuse("a latitude over 90",
  commit(as.reader, [set(locationPath(JOURNAL), location({ lat: 100 }), ["savedAt"])]));
await refuse("a location with an unknown field",
  commit(as.reader, [set(locationPath(JOURNAL), location({ address: "Door 4-12" }), ["savedAt"])]));
await refuse("a private document other than location",
  commit(as.reader, [set(`cropJournals/${JOURNAL}/private/notes`, location(), ["savedAt"])]));

// Deleting it
await refuse("another reader deletes it", commit(as.reader2, [del(journalPath(JOURNAL))]));
await refuse("another reader deletes the exact location", commit(as.reader2, [del(locationPath(JOURNAL))]));
await allow("the owner deletes it with its location",
  commit(as.reader, [del(locationPath(JOURNAL)), del(journalPath(JOURNAL))]));
await commit(OWNER, [set(journalPath(at(90)), journal())]);
await allow("the site admin deletes someone's journal", commit(as.admin, [del(journalPath(at(90)))]));

// ---------- crop journals: the ledger (entries) and the settlement ----------

const LEDGER = "ledgerjournal0000001"; // Rani's journal
await commit(OWNER, [set(journalPath(LEDGER), journal())]);
const entryPath = (id) => `cropJournals/${LEDGER}/entries/${id}`;
const entry = (extra = {}) => ({
  date: "2026-06-25",
  kind: "out",
  category: "labour",
  item: "Transplanting, 8 people",
  amount: 4800,
  note: "Rain stopped work on day one.",
  settlementId: "",
  ...extra,
});
let entryNo = 1;
const nextEntry = () => `entry${String(entryNo++).padStart(15, "0")}`;
const addEntry = (t, data, id = nextEntry()) => commit(t, [create(entryPath(id), data, ["createdAt", "updatedAt"])]);

const FIRST = "entry000000000000000";
await allow("the owner adds money spent", addEntry(as.reader, entry(), FIRST));
await allow("the owner adds money received from a sale",
  addEntry(as.reader, entry({ kind: "in", category: "sale", item: "Sold 42 bags", amount: 148000, note: "" })));
await allow("the owner adds a subsidy", addEntry(as.reader, entry({ kind: "in", category: "subsidy", item: "Rythu Bharosa" })));
await refuse("another reader adds an entry to Rani's journal", addEntry(as.reader2, entry()));
await refuse("a signed-out visitor adds an entry", addEntry(as.none, entry()));
await refuse("an anonymous session adds an entry", addEntry(as.anon, entry()));
await refuse("an entry with an id that isn't an auto-ID", addEntry(as.reader, entry(), "short"));
await refuse("an amount of 0", addEntry(as.reader, entry({ amount: 0 })));
await refuse("a negative amount", addEntry(as.reader, entry({ amount: -500 })));
await refuse("an amount with paise", addEntry(as.reader, entry({ amount: 4800.5 })));
await refuse("an amount over 1 crore", addEntry(as.reader, entry({ amount: 10000001 })));
await refuse("an amount written as text", addEntry(as.reader, entry({ amount: "4800" })));
await refuse("an unknown kind", addEntry(as.reader, entry({ kind: "loan" })));
await refuse("a money-in category on money spent", addEntry(as.reader, entry({ category: "sale" })));
await refuse("a money-spent category on money received", addEntry(as.reader, entry({ kind: "in", category: "labour" })));
await refuse("an unknown category", addEntry(as.reader, entry({ category: "party" })));
await refuse("an entry with no item", addEntry(as.reader, entry({ item: "" })));
await refuse("an item over 80 characters", addEntry(as.reader, entry({ item: "x".repeat(81) })));
await refuse("an experience over 2,000 characters", addEntry(as.reader, entry({ note: "x".repeat(2001) })));
await refuse("a date in another format", addEntry(as.reader, entry({ date: "25/06/2026" })));
await refuse("an entry with an unknown field", addEntry(as.reader, entry({ receipt: "photo" })));
await refuse("a createdAt set by the browser",
  commit(as.reader, [create(entryPath(nextEntry()), entry({ createdAt: "2026-01-01" }), ["updatedAt"])]));

await allow("a signed-out visitor reads an entry", read(as.none, entryPath(FIRST)));
await allow("the owner corrects an amount", commit(as.reader, [patch(entryPath(FIRST), { amount: 5200 }, ["updatedAt"])]));
await allow("the owner adds an experience later",
  commit(as.reader, [patch(entryPath(FIRST), { note: "Took two days because of rain." }, ["updatedAt"])]));
await refuse("another reader edits an entry", commit(as.reader2, [patch(entryPath(FIRST), { amount: 1 }, ["updatedAt"])]));
await refuse("the owner changes when an entry was created",
  commit(as.reader, [patch(entryPath(FIRST), { amount: 5200 }, ["createdAt", "updatedAt"])]));
await refuse("the owner breaks an entry while editing", commit(as.reader, [patch(entryPath(FIRST), { amount: 0 }, ["updatedAt"])]));
await refuse("another reader deletes an entry", commit(as.reader2, [del(entryPath(FIRST))]));
await allow("the owner deletes an entry", commit(as.reader, [del(entryPath(FIRST))]));

// ---------- rounds: settlements/{id}, and entries tagged to them ----------

/** A copy of `data` without one field */
const without = (data, key) => Object.fromEntries(Object.entries(data).filter(([k]) => k !== key));
const roundPath = (journal, id) => `cropJournals/${journal}/settlements/${id}`;
const round = (extra = {}) => ({ round: 1, settledOn: "2026-11-05", quantity: 42, unit: "bags", note: "Waited ten days.", final: false, ...extra });
let roundNo = 1;
const nextRound = () => `round${String(roundNo++).padStart(15, "0")}`;
const tag = (entryId, settlementId) => patch(entryPath(entryId), { settlementId }, ["updatedAt"]);
/** Settles a round of LEDGER and tags the given entries to it, in one batch, as the app does */
const settle = (t, data, entryIds = [], id = nextRound(), journalId = LEDGER) =>
  commit(t, [create(roundPath(journalId, id), data, ["createdAt", "updatedAt"]), ...entryIds.map((e) => tag(e, id))]);
/** Every round of every journal, as the We Farm At list reads them (a collection group query) */
async function listRounds(t) {
  const res = await fetch(`${ROOT}:runQuery`, {
    method: "POST",
    headers: headers(t),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "settlements", allDescendants: true }] } }),
  });
  if (!res.ok) return outcome(res);
  const rows = await res.json();
  const error = rows.find((row) => row.error)?.error;
  if (!error) return true;
  if (error.status === "PERMISSION_DENIED") return false;
  throw new Error(`unexpected query error: ${JSON.stringify(error).slice(0, 300)}`);
}

const SEED_A = "entryseed00000000001";
const SEED_B = "entryseed00000000002";
const SEED_C = "entryseed00000000003";
for (const id of [SEED_A, SEED_B, SEED_C]) await addEntry(as.reader, entry(), id);

const R1 = "roundone000000000001";
await allow("the owner settles round 1 and tags two entries in the same batch", settle(as.reader, round(), [SEED_A, SEED_B], R1));
await allow("a signed-out visitor reads a round", read(as.none, roundPath(LEDGER, R1)));
await allow("a signed-out visitor lists every journal's rounds", listRounds(as.none));
await allow("the owner moves an entry into round 1 later", commit(as.reader, [tag(SEED_C, R1)]));
await allow("the owner moves it back to the open round", commit(as.reader, [tag(SEED_C, "")]));
await refuse("an entry tagged to a round that doesn't exist", commit(as.reader, [tag(SEED_C, "roundmissing00000001")]));
await refuse("an entry tagged to a round id that isn't an auto-ID", commit(as.reader, [tag(SEED_C, "round-1")]));
await commit(OWNER, [set(journalPath("ledgerjournal0000003"), journal()), set(roundPath("ledgerjournal0000003", "roundother000000001"), { ...round(), createdAt: "2026-11-05", updatedAt: "2026-11-05" })]);
await refuse("an entry tagged to a round of another journal", commit(as.reader, [tag(SEED_C, "roundother000000001")]));
await refuse("another reader tags Rani's entry", commit(as.reader2, [tag(SEED_C, R1)]));
await refuse("an entry without settlementId (the shape before rounds)", addEntry(as.reader, without(entry(), "settlementId")));

await allow("the owner settles round 2 without a quantity", settle(as.reader, round({ round: 2, quantity: null, unit: "" }), [SEED_C]));
await allow("a final round, which ends the crop", settle(as.reader, round({ round: 3, final: true })));
await allow("a quantity of 12.5 quintals", settle(as.reader, round({ round: 4, quantity: 12.5, unit: "quintals" })));
await refuse("another reader settles a round of Rani's crop", settle(as.reader2, round()));
await refuse("a signed-out visitor settles a round", settle(as.none, round()));
await refuse("round 0", settle(as.reader, round({ round: 0 })));
await refuse("round 1.5", settle(as.reader, round({ round: 1.5 })));
await refuse("a round number written as text", settle(as.reader, round({ round: "1" })));
await refuse("final written as text", settle(as.reader, round({ final: "yes" })));
await refuse("a round without final", settle(as.reader, without(round(), "final")));
await refuse("a quantity without a unit", settle(as.reader, round({ unit: "" })));
await refuse("a unit with no quantity", settle(as.reader, round({ quantity: null, unit: "bags" })));
await refuse("an unknown unit", settle(as.reader, round({ unit: "baskets" })));
await refuse("a quantity of 0", settle(as.reader, round({ quantity: 0 })));
await refuse("a profit typed into a round", settle(as.reader, round({ profit: 999999 })));
await refuse("a round note over 2,000 characters", settle(as.reader, round({ note: "x".repeat(2001) })));
await refuse("a round id that isn't an auto-ID", settle(as.reader, round(), [], "round-1"));
await refuse("a createdAt set by the browser",
  commit(as.reader, [create(roundPath(LEDGER, nextRound()), { ...round(), createdAt: "2026-01-01" }, ["updatedAt"])]));

await allow("the owner edits round 1's note", commit(as.reader, [patch(roundPath(LEDGER, R1), { note: "Better price after ten days." }, ["updatedAt"])]));
await allow("the owner marks round 1 as the end of the crop", commit(as.reader, [patch(roundPath(LEDGER, R1), { final: true }, ["updatedAt"])]));
await allow("the owner reopens the crop", commit(as.reader, [patch(roundPath(LEDGER, R1), { final: false }, ["updatedAt"])]));
await refuse("the owner changes when round 1 was created",
  commit(as.reader, [patch(roundPath(LEDGER, R1), { note: "x" }, ["createdAt", "updatedAt"])]));
await refuse("another reader edits round 1", commit(as.reader2, [patch(roundPath(LEDGER, R1), { note: "x" }, ["updatedAt"])]));
await refuse("another reader undoes round 1", commit(as.reader2, [del(roundPath(LEDGER, R1))]));
await allow("the owner undoes round 1, untagging its entries in the same batch",
  commit(as.reader, [tag(SEED_A, ""), tag(SEED_B, ""), del(roundPath(LEDGER, R1))]));

// The rules can't search entries, so they can't stop a round being deleted while an entry still
// points at it; the app untags them in the same batch, and reads a tag to a missing round as open.
// Such an entry can still be fixed:
await commit(OWNER, [patch(entryPath(SEED_C), { settlementId: "roundgone0000000001" })]);
await allow("the owner fixes an entry whose round was deleted", commit(as.reader, [tag(SEED_C, "")]));

// The single settlement from before rounds: nothing new can be saved, an old one can be undone
const OLD = `cropJournals/${LEDGER}/settlement/main`;
const oldSettlement = { settledOn: "2026-11-05", quantity: 42, unit: "bags", note: "", updatedAt: "2026-11-05" };
await refuse("the owner saves a settlement the old way", commit(as.reader, [set(OLD, oldSettlement)]));
await commit(OWNER, [set(OLD, oldSettlement)]);
await allow("a signed-out visitor reads an old settlement", read(as.none, OLD));
await refuse("another reader deletes the old settlement", commit(as.reader2, [del(OLD)]));
await allow("the owner undoes the old settlement", commit(as.reader, [del(OLD)]));

// A blocked owner can no longer change their ledger
await commit(OWNER, [set("users/reader2", { role: "reader", status: "blocked" }), set(journalPath("ledgerjournal0000002"), journal({ ownerUid: "reader2" }))]);
await refuse("a blocked owner adds an entry",
  commit(as.reader2, [create(`cropJournals/ledgerjournal0000002/entries/${nextEntry()}`, entry(), ["createdAt", "updatedAt"])]));
await commit(OWNER, [set("users/reader2", { role: "reader", status: "active" })]);

// ---------- notes/{id}: the timeline, and noteImages/{id}: their photos as bytes ----------

const notePath = (journal, id) => `cropJournals/${journal}/notes/${id}`;
const photoPath = (journal, id) => `cropJournals/${journal}/noteImages/${id}`;
const note = (extra = {}) => ({ notedOn: "2026-08-14", text: "First flowers on the east rows.", imageIds: [], ...extra });
let noteNo = 1;
const nextNote = () => `note${String(noteNo++).padStart(16, "0")}`;
const addNote = (t, data, id = nextNote(), journalId = LEDGER) =>
  commit(t, [create(notePath(journalId, id), data, ["createdAt", "updatedAt"])]);
const PHOTO = "photo000000000000001";
const NOTE1 = "note0000000000000000";
const photo = (extra = {}) => ({ noteId: NOTE1, mime: "image/webp", variant: "full", width: 1600, height: 1200, bytes: Buffer.alloc(2048, 7), ...extra });
const small = (extra = {}) => ({ noteId: NOTE1, mime: "image/webp", variant: "small", bytes: Buffer.alloc(512, 7), ...extra });
const addPhoto = (t, id, data, journalId = LEDGER) => commit(t, [create(photoPath(journalId, id), data, ["createdAt"])]);

await allow("the owner adds a note with no money", addNote(as.reader, note(), NOTE1));
await allow("the owner adds a photo, full size, as bytes", addPhoto(as.reader, PHOTO, photo()));
await allow("the owner adds its small copy", addPhoto(as.reader, `${PHOTO}_sm`, small()));
await allow("the owner adds a note with only photos",
  addNote(as.reader, note({ text: "", imageIds: [PHOTO, "photo000000000000002"] })));
await allow("the owner adds a note with 4 photos",
  addNote(as.reader, note({ imageIds: ["photo000000000000001", "photo000000000000002", "photo000000000000003", "photo000000000000004"] })));
await allow("a note of 4,000 characters", addNote(as.reader, note({ text: "x".repeat(4000) })));
await refuse("a note with 5 photos",
  addNote(as.reader, note({ imageIds: ["photo000000000000001", "photo000000000000002", "photo000000000000003", "photo000000000000004", "photo000000000000005"] })));
await refuse("a note with no text and no photos", addNote(as.reader, note({ text: "" })));
await refuse("a note over 4,000 characters", addNote(as.reader, note({ text: "x".repeat(4001) })));
await refuse("a photo id that isn't an auto-ID", addNote(as.reader, note({ imageIds: ["../images/x"] })));
await refuse("a bad photo id in the fourth place",
  addNote(as.reader, note({ imageIds: ["photo000000000000001", "photo000000000000002", "photo000000000000003", "bad"] })));
await refuse("photo ids that aren't a list", addNote(as.reader, note({ imageIds: "photo000000000000001" })));
await refuse("a note date in another format", addNote(as.reader, note({ notedOn: "14/08/2026" })));
await refuse("a note with an unknown field", addNote(as.reader, note({ amount: 500 })));
await refuse("a note with an id that isn't an auto-ID", addNote(as.reader, note(), "short"));
await refuse("a note's createdAt set by the browser",
  commit(as.reader, [create(notePath(LEDGER, nextNote()), note({ createdAt: "2026-01-01" }), ["updatedAt"])]));
await refuse("another reader adds a note to Rani's journal", addNote(as.reader2, note()));
await refuse("a signed-out visitor adds a note", addNote(as.none, note()));
await refuse("an anonymous session adds a note", addNote(as.anon, note()));
await refuse("a note in a journal that doesn't exist", addNote(as.reader, note(), nextNote(), "nojournal00000000001"));

await allow("a signed-out visitor reads a note", read(as.none, notePath(LEDGER, NOTE1)));
await allow("the owner edits a note", commit(as.reader, [patch(notePath(LEDGER, NOTE1), { text: "Flowers on all rows now." }, ["updatedAt"])]));
await allow("the owner adds a photo to a note later",
  commit(as.reader, [patch(notePath(LEDGER, NOTE1), { imageIds: [PHOTO] }, ["updatedAt"])]));
await refuse("the owner empties a note completely",
  commit(as.reader, [patch(notePath(LEDGER, NOTE1), { text: "", imageIds: [] }, ["updatedAt"])]));
await refuse("the owner changes when a note was created",
  commit(as.reader, [patch(notePath(LEDGER, NOTE1), { text: "x" }, ["createdAt", "updatedAt"])]));
await refuse("an edit without the server's time",
  commit(as.reader, [patch(notePath(LEDGER, NOTE1), { text: "x", updatedAt: "2026-01-01" })]));
await refuse("another reader edits a note", commit(as.reader2, [patch(notePath(LEDGER, NOTE1), { text: "x" }, ["updatedAt"])]));

// Photos
await allow("a signed-out visitor reads a photo", read(as.none, photoPath(LEDGER, PHOTO)));
await allow("a JPEG photo", addPhoto(as.reader, "photo000000000000002", photo({ mime: "image/jpeg" })));
await allow("a photo of 700 KB", addPhoto(as.reader, "photo000000000000003", photo({ bytes: Buffer.alloc(700 * 1024, 1) })));
await refuse("a photo over 700 KB", addPhoto(as.reader, "photo000000000000004", photo({ bytes: Buffer.alloc(700 * 1024 + 1, 1) })));
await refuse("a photo with no bytes", addPhoto(as.reader, "photo000000000000004", photo({ bytes: Buffer.alloc(0) })));
await refuse("a photo stored as base64 text", addPhoto(as.reader, "photo000000000000004", photo({ bytes: Buffer.alloc(64, 1).toString("base64") })));
await refuse("a PNG or other kind of file", addPhoto(as.reader, "photo000000000000004", photo({ mime: "image/png" })));
await refuse("a full photo wider than 1600px", addPhoto(as.reader, "photo000000000000004", photo({ width: 4000 })));
await refuse("a full photo without its size", addPhoto(as.reader, "photo000000000000004", without(photo(), "height")));
await refuse("a full photo marked small", addPhoto(as.reader, "photo000000000000004", photo({ variant: "small" })));
await refuse("a small copy with a full photo's fields", addPhoto(as.reader, "photo000000000000004_sm", photo({ variant: "small" })));
await refuse("a photo with an id that isn't an auto-ID", addPhoto(as.reader, "photo", photo()));
await refuse("a photo for a note id that isn't an auto-ID", addPhoto(as.reader, "photo000000000000004", photo({ noteId: "x" })));
await refuse("a photo with an unknown field", addPhoto(as.reader, "photo000000000000004", photo({ caption: "flowers" })));
await refuse("a photo's createdAt set by the browser",
  commit(as.reader, [create(photoPath(LEDGER, "photo000000000000004"), photo({ createdAt: "2026-01-01" }))]));
await refuse("another reader adds a photo to Rani's journal", addPhoto(as.reader2, "photo000000000000004", photo()));
await refuse("a signed-out visitor adds a photo", addPhoto(as.none, "photo000000000000004", photo()));
await refuse("the owner replaces a saved photo with another valid one",
  commit(as.reader, [set(photoPath(LEDGER, PHOTO), photo({ bytes: Buffer.alloc(16, 2) }), ["createdAt"])]));
await refuse("another reader deletes a photo", commit(as.reader2, [del(photoPath(LEDGER, PHOTO))]));
await refuse("another reader deletes a note", commit(as.reader2, [del(notePath(LEDGER, NOTE1))]));
await allow("the owner deletes a note and its photos in one batch",
  commit(as.reader, [del(notePath(LEDGER, NOTE1)), del(photoPath(LEDGER, PHOTO)), del(photoPath(LEDGER, `${PHOTO}_sm`))]));

// ---------- crop journal comments: cropJournals/{id}/comments/main ----------

// The writer's journal, so the readers commenting on it aren't its farmer
const farmerJournal = () => journal({ ownerUid: "writer", ownerName: "Test Writer", ownerPhoto: null });
const ASKED = "askedjournal00000001";
const TALK = "talkjournal000000001";
await commit(OWNER, [set(journalPath(ASKED), farmerJournal()), set(journalPath(TALK), farmerJournal())]);
await commentRules(journalPath(ASKED), "journal", as.writer);
const FARMER = "farmersays0001";
await allow("the farmer answers on their own journal", addComment(as.writer, journalPath(TALK), { ...say(), uid: "writer", name: "Test Writer", photo: null }, FARMER));
await refuse("a reader deletes the farmer's comment", removeComment(as.reader2, journalPath(TALK), FARMER));
await refuse("another journal's farmer deletes a comment here", removeComment(as.reader, journalPath(TALK), FARMER));
await allow("the farmer deletes their own comment", removeComment(as.writer, journalPath(TALK), FARMER));
await refuse("a comment on a journal that doesn't exist", addComment(as.reader, journalPath("nojournal00000000002"), say()));
const stray = nextComment();
await refuse("comments kept anywhere but comments/main", commit(as.reader, [{
  update: { name: `${NAME}/cropJournals/${TALK}/comments/other`, fields: fields({ items: { [stray]: say() }, lastId: stray }) },
  updateMask: { fieldPaths: [`items.${stray}`, "lastId", "updatedAt"] },
  updateTransforms: now(`items.${stray}.at`, "updatedAt"),
}]));
await allow("the farmer deletes the comments with the journal", commit(as.writer, [del(commentsOf(journalPath(TALK)))]));
await addComment(as.reader, journalPath(TALK), say());
await refuse("a reader deletes a journal's comments document", commit(as.reader, [del(commentsOf(journalPath(TALK)))]));
await allow("the site admin deletes a journal's comments", commit(as.admin, [del(commentsOf(journalPath(TALK)))]));

// A blocked owner can no longer add notes or photos
await commit(OWNER, [set("users/reader2", { role: "reader", status: "blocked" })]);
await refuse("a blocked owner adds a note", addNote(as.reader2, note(), nextNote(), "ledgerjournal0000002"));
await refuse("a blocked owner adds a photo", addPhoto(as.reader2, PHOTO, photo(), "ledgerjournal0000002"));
await commit(OWNER, [set("users/reader2", { role: "reader", status: "active" })]);

// ---------- traffic ----------

await commit(OWNER, [set("traffic/total", { views: 5 }), set("traffic/days/d/2026-12-20", { views: 2 })]);
for (const who of ["none", "anon", "reader", "writer", "admin"]) {
  await refuse(`${who} writes the totals`, commit(as[who], [set("traffic/total", { views: 999 })]));
  await refuse(`${who} adds a day`, commit(as[who], [set("traffic/days/d/2026-12-21", { views: 1 })]));
}
await refuse("a signed-out visitor reads the totals", read(as.none, "traffic/total"));
await refuse("a reader reads a day", read(as.reader, "traffic/days/d/2026-12-20"));
await refuse("a writer reads the totals", read(as.writer, "traffic/total"));
await allow("the site admin reads the totals", read(as.admin, "traffic/total"));
await allow("the site admin reads a day", read(as.admin, "traffic/days/d/2026-12-20"));

// ---------- result ----------

console.log(`test-rules: ${passed} passed, ${failed.length} failed`);
for (const line of failed) console.log(`  ✗ ${line}`);
process.exit(failed.length ? 1 : 0);
