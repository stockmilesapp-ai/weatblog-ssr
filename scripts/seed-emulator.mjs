// Test data for the Firebase Emulator: four accounts and three posts (published Code, draft Code,
// published Write) for the writer.
// Writes ONLY to the emulator: it stops unless FIRESTORE_EMULATOR_HOST and
// FIREBASE_AUTH_EMULATOR_HOST point at localhost, and the project is a "demo-" project,
// which Firebase never connects to a real database.
//
// Run by `npm run dev:studio` (firebase emulators:exec sets both variables).

const PROJECT = "demo-weatblog";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST ?? "";
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
const isLocal = (host) => /^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host);

if (!isLocal(firestoreHost) || !isLocal(authHost)) {
  console.error("seed-emulator: not running against the emulator, so nothing was written.");
  process.exit(1);
}

const docs = `http://${firestoreHost}/v1/projects/${PROJECT}/databases/(default)/documents`;
// The emulator lets "Bearer owner" write past the security rules, like the Admin SDK.
const owner = { Authorization: "Bearer owner", "Content-Type": "application/json" };

/** A Google account in the Auth emulator, so its sign-in popup can list it. Returns the uid. */
async function googleAccount({ sub, email, name }) {
  const idToken = JSON.stringify({ sub, email, name, email_verified: true });
  const res = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=emulator`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestUri: "http://localhost",
        postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`,
        returnSecureToken: true,
      }),
    },
  );
  if (!res.ok) throw new Error(`Auth emulator: ${res.status} ${await res.text()}`);
  return (await res.json()).localId;
}

const encode = (value) => {
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (value instanceof Uint8Array) return { bytesValue: Buffer.from(value).toString("base64") };
  return { stringValue: String(value) };
};

/** Writes a document; with `only`, changes just those fields of an existing one */
async function put(path, data, only) {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));
  const mask = only ? `?${only.map((f) => `updateMask.fieldPaths=${f}`).join("&")}` : "";
  const res = await fetch(`${docs}/${path}${mask}`, { method: "PATCH", headers: owner, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`Firestore emulator ${path}: ${res.status} ${await res.text()}`);
}

const now = new Date();

const writer = await googleAccount({ sub: "seed-writer", email: "writer@example.com", name: "Test Writer" });
const reader = await googleAccount({ sub: "seed-reader", email: "reader@example.com", name: "Test Reader" });
const pending = await googleAccount({ sub: "seed-pending", email: "pending@example.com", name: "Pending Writer" });
// An approved writer with no posts and no page link yet: the studio's empty list
const fresh = await googleAccount({ sub: "seed-fresh", email: "new-writer@example.com", name: "New Writer" });

const user = (name, role, status, handle) => ({
  displayName: name, photoURL: null, role, status, handle, createdAt: now, lastLoginAt: now,
});
await put(`users/${writer}`, { ...user("Test Writer", "platform_admin", "active", "veera"), approvedAt: now });
await put(`users/${reader}`, user("Test Reader", "reader", "active", null));
await put(`users/${pending}`, user("Pending Writer", "writer", "pending", null));
await put(`users/${fresh}`, { ...user("New Writer", "writer", "active", null), approvedAt: now });
await put("handles/veera", { uid: writer });

const postId = "seedpost000000000001";
await put(`posts/${postId}`, {
  ownerUid: writer,
  format: "html",
  status: "published",
  title: "Hello from the emulator",
  slug: "hello-from-the-emulator",
  excerpt: "A test post that lives only in the Firebase Emulator.",
  readingMinutes: 1,
  tags: [],
  category: null,
  commentsClosed: false,
  createdAt: now,
  updatedAt: now,
  wordCount: 9,
  publishedAt: now,
});
// A small Code post: Tailwind classes, a theme colour, a breakpoint and its own script
const source = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Hello from the emulator</title>
  <style type="text/tailwindcss">
    @theme { --color-soil: #5b3a1e; }
  </style>
</head>
<body class="bg-amber-50">
  <main class="mx-auto max-w-2xl px-5 py-10 md:py-16">
    <h1 class="text-3xl font-bold text-soil md:text-5xl">Hello from the emulator</h1>
    <p class="mt-4 text-lg">This post exists only on this computer.</p>
    <button id="count" class="mt-6 rounded bg-soil px-4 py-2 text-white">Clicked 0 times</button>
  </main>
  <script>
    const root = window.weatPostRoot ?? document;
    let n = 0;
    const button = root.getElementById("count");
    button.addEventListener("click", () => { n++; button.textContent = "Clicked " + n + " times"; });
  </script>
</body>
</html>
`;
await put(`posts/${postId}/body/main`, {
  html: '<div data-post-root lang="en"><div data-post-body><h1>Hello from the emulator</h1><p>This post exists only on this computer.</p></div></div>',
  css: "",
  source,
  updatedAt: now,
});

const daysAgo = (n) => new Date(now.getTime() - n * 86_400_000);

// A Code draft, edited yesterday: no View link, Edit goes to the editor
await put("posts/seedpost000000000002", {
  ownerUid: writer,
  format: "html",
  status: "draft",
  title: "",
  slug: null,
  excerpt: "",
  readingMinutes: 1,
  wordCount: 0,
  tags: [],
  category: null,
  commentsClosed: false,
  createdAt: daysAgo(1),
  updatedAt: daysAgo(1),
});
await put("posts/seedpost000000000002/body/main", { html: "", css: "", source: "", updatedAt: daysAgo(1) });

// A Write-mode post from the old app, edited last week: listed, but not editable here yet
await put("posts/seedpost000000000003", {
  ownerUid: writer,
  format: "rich",
  status: "published",
  title: "నల్లరేగడి నేలలో మొదటి పంట",
  slug: "first-crop",
  excerpt: "A Write-mode post from the old app.",
  readingMinutes: 1,
  wordCount: 120,
  tags: [],
  category: null,
  commentsClosed: false,
  createdAt: daysAgo(7),
  updatedAt: daysAgo(7),
  publishedAt: daysAgo(7),
});
await put("posts/seedpost000000000003/body/main", {
  html: "<p>నల్లరేగడి నేలలో మొదటి పంట.</p>",
  updatedAt: daysAgo(7),
});

// An old Code post saved with html but no source: the editor keeps saving off so it isn't wiped
await put("posts/seedpost000000000004", {
  ownerUid: writer,
  format: "html",
  status: "draft",
  title: "An old Code post without source",
  slug: null,
  excerpt: "Saved by an early version of the old app.",
  readingMinutes: 1,
  wordCount: 6,
  tags: [],
  category: null,
  commentsClosed: false,
  createdAt: daysAgo(30),
  updatedAt: daysAgo(30),
});
await put("posts/seedpost000000000004/body/main", {
  html: "<p>This post has only its html.</p>",
  css: "",
  source: "",
  updatedAt: daysAgo(30),
});

// A draft left for 10 days: post 1 uses seedimage0000000keep, not seedimage00000unused.
// Opening the posts list removes the unused one (both sizes) and the draft doc.
const pixel = Uint8Array.from(
  Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64"), // 1×1 WebP
);
for (const id of ["seedimage0000000keep", "seedimage00000unused"]) {
  const common = { ownerUid: writer, postId, mime: "image/webp", createdAt: daysAgo(10), bytes: pixel };
  await put(`images/${id}`, { ...common, variant: "full", width: 1, height: 1 });
  await put(`images/${id}_sm`, { ...common, variant: "small" });
}
await put(`drafts/${postId}`, {
  ownerUid: writer,
  imageIds: ["seedimage0000000keep", "seedimage00000unused"],
  updatedAt: daysAgo(10),
});
await put(`posts/${postId}`, { imageIds: ["seedimage0000000keep"] }, ["imageIds"]);

// An existing category, offered as a suggestion in the editor
await put("categories/farming", { createdAt: daysAgo(30) });

console.log(
  "seed-emulator: 4 accounts (writer@, new-writer@, reader@, pending@example.com), 4 posts and an old draft written to the emulator.",
);
