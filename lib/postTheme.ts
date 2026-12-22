// Shared by published posts and Studio. Keep the compiled theme private to the
// shadow root. Only bridge templates using the blog's paper/ink conventions.
export const POST_THEME = `
[data-post-body]:is(.bg-cream.text-ink, .bg-stone-50.text-stone-800, .bg-page) {
  --color-cream: var(--wb-page);
  --color-ink: var(--wb-ink);
  --color-muted: var(--wb-muted);
  --color-soil: var(--wb-soil);
  --color-leaf: var(--wb-leaf);
  --container-3xl: 44rem;
  --leading-loose: 1.9;
  --text-lg--line-height: 1.7;
  --font-serif: Georgia, "Times New Roman", serif;
  background: var(--wb-page);
  color: var(--wb-ink);
  overflow-wrap: anywhere;

  & .bg-white { background-color: var(--wb-surface); }
  & .bg-sand { background-color: var(--wb-paper); }
  & .border-sand { border-color: var(--wb-line); }
  & .bg-leaf-light { background-color: color-mix(in srgb, var(--wb-leaf) 10%, var(--wb-page)); }
  & .text-soil-dark { color: var(--wb-soil); }
  & .text-clay { color: var(--wb-category-clay); }
  & .bg-soil, & .bg-soil-dark {
    --color-cream: #fff9ed;
    --color-soil: #503420;
    --color-sand: #f2e6d4;
    background-color: var(--wb-banner);
    color: var(--color-cream);
    & .text-clay { color: #ffbe8f; }
  }
  & .bg-leaf, & .bg-clay, & .bg-muted, & [data-filter][aria-pressed=true] {
    color: var(--wb-page);
    & .text-leaf-light { color: inherit; }
  }
  & .bg-clay { background-color: var(--wb-category-clay); }
  & .bg-leaf { background-color: var(--wb-leaf); }
  & [data-filter][aria-pressed=true] { background-color: var(--wb-leaf); }
  & [class~="text-ink/60"] { color: var(--wb-muted); }
  & [aria-label="Language"] { margin-bottom: .5rem; gap: .25rem; }
  & [aria-label="Language"] button {
    font-size: .9rem; font-weight: 600; padding: .4rem .85rem;
    border-radius: .6rem; border-color: var(--wb-line);
  }
  & [aria-label="Language"] button[aria-pressed=true] {
    color: var(--wb-page); background-color: var(--wb-leaf);
  }
  & :is(button,summary,a):focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  & :is(button[data-lang], [data-filter]) { min-height: 2.5rem; cursor: pointer; }
  & h1 { font-size: clamp(1.9rem, 4.1vw, 2.8rem); line-height: 1.13; letter-spacing: -.025em; text-wrap: balance; }
  & h2 { text-wrap: balance; }
  & :is(h1,h2,h3) :is(.te, [lang=te]), & :is(h1,h2,h3):lang(te) {
    font-family: system-ui, "Noto Sans Telugu", sans-serif; letter-spacing: normal; line-height: 1.5;
  }
  & :is(p,li):lang(te), & p.te, & li.te { line-height: 1.9; }
  & [data-cmd], & pre:has(code) {
    --color-cream: var(--wb-code-text);
    background: var(--wb-code);
    color: var(--wb-code-text);
    border-radius: .75rem;
  }
  & pre:has(code) { overflow-x: auto; padding: 1rem; }
  & [data-cmd] button { cursor: pointer; flex-shrink: 0; min-height: 2rem; }
  & [data-cmd] code, & pre code { tab-size: 2; font-size: .9rem; line-height: 1.7; }
  & .hljs-comment { color: #adbcaf; }
  & :is(.hljs-keyword,.hljs-attr,.hljs-name,.hljs-built_in) { color: #99dbb3; }
  & :is(.hljs-string,.hljs-number,.hljs-literal) { color: #ffcd96; }
  & :is(.hljs-variable,.hljs-title) { color: #b4ceff; }
  & .wb-copy { display: block; margin: .75rem 0 .35rem auto; color: var(--wb-leaf); font: 600 .875rem/2 system-ui; cursor: pointer; }
}

/* The Telugu daily reading template also builds its verse cards at runtime. */
[data-post-body].bg-stone-50.text-stone-800 {
  --color-stone-50: var(--wb-page);
  --color-stone-100: var(--wb-paper);
  --color-stone-200: var(--wb-line);
  --color-stone-300: var(--wb-control);
  --color-stone-400: var(--wb-muted);
  --color-stone-500: var(--wb-muted);
  --color-stone-600: var(--wb-muted);
  --color-stone-700: var(--wb-ink);
  --color-stone-800: var(--wb-ink);
  --color-stone-900: var(--wb-ink);
  --color-slate-50: var(--wb-paper);
  --color-slate-200: var(--wb-line);
  --color-slate-700: var(--wb-muted);
  --color-slate-800: var(--wb-ink);
  --color-teal-50: var(--wb-teal-paper);
  --color-emerald-50: var(--wb-teal-paper);
  --color-green-50: var(--wb-teal-paper);
  --color-sky-50: var(--wb-blue-paper);
  --color-sky-100: var(--wb-blue-paper);
  --color-indigo-50: var(--wb-blue-paper);
  --color-sky-600: var(--wb-category-blue);
  --color-sky-700: var(--wb-category-blue);
  --color-sky-800: var(--wb-category-blue);
  --color-sky-900: var(--wb-ink);
  --color-emerald-600: var(--wb-leaf);
  --color-emerald-800: var(--wb-leaf);
  --color-emerald-900: var(--wb-ink);
  & :is(.text-teal-900,.text-teal-800,.text-teal-600) { color: var(--wb-teal); }
  & :is(.bg-teal-700,.bg-teal-800) { color: #fff; }
  & :is(.bg-green-500,.bg-green-600,.bg-teal-500).text-white { background-color: #14654d; }
  & h1 { font-size: clamp(1.55rem, 3vw, 2.15rem); }
}

/* Let a writer's existing collection of section links become the contents rail. */
[data-post-body][class] .wb-contents {
  margin-block: 1.25rem; border-block: 1px solid var(--wb-line);
  color: var(--wb-ink); font: 400 .9rem/1.55 system-ui, sans-serif;
  & summary { padding-block: .8rem; cursor: pointer; font-weight: 600; color: var(--wb-leaf); }
  & nav { display: grid; gap: 0; margin: 0 0 .5rem; }
  & nav h2 { display: none; }
  & nav :is(ul,ol,div) { display: block; margin: 0; padding: 0; }
  & nav a, & nav a[class] {
    display: block; padding: .55rem 0; color: var(--wb-ink); background: transparent;
    border: 0; border-radius: 0; box-shadow: none; font-size: .9rem; text-decoration: none;
  }
  & nav a:hover { color: var(--wb-leaf); text-decoration: underline; text-underline-offset: .25rem; }
}
@media (min-width: 1200px) {
  [data-post-body] main.max-w-3xl:has(.wb-contents) { position: relative; }
  [data-post-body][class] .wb-contents {
    position: absolute; left: calc(50% + 23.5rem); width: min(13rem, calc(50vw - 26rem)); top: 2rem; bottom: 0;
    max-width: 13rem; margin: 0; border: none;
    & details { position: sticky; top: 5.5rem; max-height: calc(100dvh - 7rem); overflow: auto; scrollbar-width: thin; padding: .35rem .5rem; }
    & summary { border-bottom: 1px solid var(--wb-line); margin-bottom: .5rem; }
  }
}
`;
