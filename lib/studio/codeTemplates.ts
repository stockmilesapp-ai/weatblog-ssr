// The first document of a new Code post. Ported from the old app (features/code-editor/codeTemplates.ts).
// The AI prompt comes in S6.

export const STARTER_SOURCE = `<!DOCTYPE html>
<html lang="en">
<head>
<title>My new post</title>
<meta name="description" content="One or two sentences for the post card and link previews.">
<style type="text/tailwindcss">
  @theme {
    --color-paper: #fffdf8;
    --color-soil: #6b4423;
    --color-leaf: #3f7d3a;
  }
</style>
</head>
<body class="bg-paper text-stone-800 font-serif text-lg leading-relaxed">

<!-- Everything lives inside this one div. Its id is unique: p-<date>-<short-name> -->
<div id="p-new-post">

  <header class="bg-gradient-to-b from-stone-900 to-stone-700 py-14 text-white">
    <div class="mx-auto max-w-3xl px-5">
      <p class="mb-3 font-sans text-xs tracking-[0.15em] text-amber-300 uppercase">Farming</p>
      <h1 class="mb-4 text-4xl font-bold leading-tight">My new post</h1>
      <p class="text-lg text-stone-200">A short line that pulls the reader in.</p>
    </div>
  </header>

  <main class="mx-auto max-w-3xl px-5 py-10">
    <p class="mb-5">Start writing here. Type <code>class="</code> to see Tailwind suggestions,
    or an Emmet abbreviation like <code>div.card>p*2</code> and press Tab.</p>

    <button type="button" data-action="tip" class="rounded-full bg-soil px-4 py-2 font-sans text-sm text-white">
      Show a tip
    </button>
    <p data-tip class="mt-4 hidden rounded-xl border-l-4 border-leaf bg-green-50 p-4">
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
