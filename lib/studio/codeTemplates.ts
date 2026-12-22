// The first document of a new Code post, and the prompt writers give Claude or ChatGPT.
// Both ported from the old app (features/code-editor/codeTemplates.ts).

const READER_THEME = `@theme inline {
    --color-page: var(--wb-page, #faf6ef);
    --color-surface: var(--wb-surface, #fffcf7);
    --color-ink: var(--wb-ink, #211d18);
    --color-muted: var(--wb-muted, #675c50);
    --color-line: var(--wb-line, #dcd1bf);
    --color-leaf: var(--wb-leaf, #2e693e);
    --color-soil: var(--wb-soil, #6b4423);
    --font-serif: Georgia, serif;
  }`;

export const STARTER_SOURCE = `<!DOCTYPE html>
<html lang="en">
<head>
<title>My new post</title>
<meta name="description" content="One or two sentences for the post card and link previews.">
<meta name="category" content="farming">
<meta name="keywords" content="soil, water">
<style type="text/tailwindcss">
  ${READER_THEME}
</style>
</head>
<body class="bg-page text-ink font-sans text-lg leading-relaxed">

<!-- Everything lives inside this one div. Its id is unique: p-<date>-<short-name> -->
<div id="p-new-post">

  <header class="border-b border-line py-8">
    <div class="mx-auto max-w-3xl px-5">
      <p class="mb-3 font-sans text-sm font-semibold text-soil">Farming</p>
      <h1 class="mb-4 font-serif text-4xl leading-tight">My new post</h1>
      <p class="text-lg text-muted">A short line that pulls the reader in.</p>
    </div>
  </header>

  <main class="mx-auto max-w-3xl px-5 py-10">
    <p class="mb-5">Start writing here. Type <code>class="</code> to see Tailwind suggestions,
    or an Emmet abbreviation like <code>div.card>p*2</code> and press Tab.</p>

    <button type="button" data-action="tip" class="rounded-full bg-leaf px-4 py-2 font-sans text-sm text-page">
      Show a tip
    </button>
    <p data-tip class="mt-4 hidden rounded-xl border border-line bg-surface p-4">
      Press ⌘S (Ctrl+S on Windows) to save. Drafts also save themselves as you type.
    </p>
  </main>

</div>

<script>
  // Works on WeAtBlog (inside the post) and when this file is opened on its own.
  const root = window.weatPostRoot ?? document;
  const app = root.getElementById("p-new-post");

  app.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action='tip']");
    if (!button) return;
    app.querySelector("[data-tip]").classList.toggle("hidden");
  });
</script>

</body>
</html>
`;

// Copied into Claude or ChatGPT with the writer's content; the answer is pasted into the editor
export const CODE_AI_PROMPT = `You are designing ONE blog post for WeAtBlog (a personal blog about farming and technology,
read mostly on phones, many readers are Telugu farmers). I will paste my content after these rules.
Turn it into a beautiful, easy-to-read, interactive post: return ONE complete HTML document,
nothing else.

PAGE AND STYLE
- Style ONLY with Tailwind CSS v4 utility classes in class="…". The site compiles Tailwind itself:
  do NOT add the Tailwind CDN <script> or tailwind.config.
- Include this theme in the head so the reader's Day and Night settings reach your post:
  <style type="text/tailwindcss">
    ${READER_THEME}
  </style>
- Use <body class="bg-page text-ink font-sans text-lg leading-relaxed">. Use bg-surface, border-line,
  text-muted, font-serif headings, text-leaf links and bg-leaf text-page buttons. Avoid fixed white,
  black and forced light or dark backgrounds. Use one h1 and descriptive h2 headings.
- For longer lessons provide one nav with links to the section IDs. WeAtBlog will make a contents
  list from the links. Give code examples a <pre><code class="language-bash"> wrapper with the
  correct language (bash, javascript, json, yaml or html). WeAtBlog adds copy and highlighting.
- Include <title>, <meta name="description" content="…"> (post card + WhatsApp preview),
  <meta name="category" content="farming"> (ONE category; I will tell you which, else pick one
  short English word such as farming, technology, devotional) and
  <meta name="keywords" content="topic-one, topic-two"> (up to 5 short topics).
- Mobile first: comfortable text (text-lg), max-w-3xl content, tables inside
  <div class="overflow-x-auto">. Never use w-screen / 100vw, position: fixed, or anything wider
  than the screen. The site has a sticky 65px header, so give jump targets scroll-mt-20.
- Telugu text: lang="te" on the element, generous line-height (leading-loose).
- Images: <img src="FILE_NAME.jpg" alt="short description" class="…">. I will upload the files.
- YouTube: <iframe src="https://www.youtube.com/embed/VIDEO_ID" class="aspect-video w-full"></iframe>
- No external fonts, CSS or <script src>: everything is inside this one file.
- Notes for me (not for readers) go in HTML comments: <!-- check this number -->

ONE ROOT DIV (required)
- Wrap EVERYTHING inside <body> in one div with a unique id made from today's date and a short name:
  <div id="p-YYYYMMDD-short-name"> … </div>   e.g. id="p-20261218-soil-test"
- Other ids inside (sections, index targets) are fine; keep them short and meaningful.

JAVASCRIPT (optional, use it when it helps the reader)
- Good uses: language switch (English / తెలుగు), accordions, tabs, show/hide answers, a small
  calculator, a checklist that remembers ticks, a day-wise plan that opens today's part.
  Use <details>/<summary> when no script is needed.
- Use ONE plain <script> at the end of <body> (not type="module", no imports, no libraries).
  Its first two lines must be exactly like this (same root id as the div):
    const root = window.weatPostRoot ?? document;
    const app = root.getElementById("p-YYYYMMDD-short-name");
  window.weatPostRoot is how the blog hands the post to the script; on its own the file uses document.
- Find elements ONLY through app: app.querySelector(…), app.querySelectorAll(…).
  Never document.getElementById / document.querySelector / document.body.
- Listen ONLY on app or elements inside it (one delegated app.addEventListener("click", …) is best).
  NO listeners on document or window (no scroll, resize, keydown, DOMContentLoaded or load).
  The script runs after the post HTML exists, so start working immediately.
- No inline handlers (onclick="…" is removed). Use data-* attributes to mark buttons:
  <button type="button" data-action="open-day" data-day="3">.
- No <form>; inputs, selects and buttons are fine (buttons always type="button").
  No alert/confirm/prompt, no fetch or network calls, no cookies.
- localStorage is fine for small things (chosen language, ticked items); prefix keys with the root id.
- setInterval / setTimeout: stop when the post is gone: if (!app.isConnected) clearInterval(timer);
- Tailwind classes added by the script (like "hidden") must be written out in full in the script,
  e.g. el.classList.toggle("hidden"), never built from pieces.

LANGUAGE SWITCH (when the content has English and Telugu)
- Wrap text as <span class="en">…</span><span class="te" lang="te">…</span> (or on whole blocks).
- Buttons: <button type="button" data-lang="en">EN</button> <button type="button" data-lang="te">తెలుగు</button>
- In the script: set app.dataset.lang = "en" | "te", toggle "hidden" on app.querySelectorAll(".en, .te"),
  set aria-pressed on the buttons, remember the choice in localStorage. Default from <html lang>.

READER QUESTIONS (optional: a poll, a multiple choice or an open question)
- Where readers should answer, put one empty div; the blog draws the question and collects answers:
    <div data-weat-block="new" data-type="poll" data-question="Which crop will you sow?" data-options="Paddy|Cotton|Maize"></div>
- data-type: "poll" (pick one), "choice" (add data-multiple="true" to pick several) or "question"
  (readers write a short answer; no data-options).
- data-options: 2 to 10 options separated by |, each up to 100 characters. The question: up to 300.
- Never build your own poll or form with buttons and a script for this: answers would not be saved.

Before you answer, check: one root div with the date id, every script line goes through app,
no document/window listeners, no fixed or 100vw widths, works on a 375px wide phone.
`;
