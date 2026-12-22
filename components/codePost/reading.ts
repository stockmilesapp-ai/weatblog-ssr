/** Use the writer's navigation itself, preserving languages, events and fragment IDs.
 * Interactive day pickers, filters and external links are deliberately left in place. */
export function enhanceReading(root: ShadowRoot) {
  const body = root.querySelector<HTMLElement>("[data-post-body]");
  if (!body?.matches(".bg-cream.text-ink, .bg-page, .bg-stone-50.text-stone-800")) return () => {};

  const cleanups: (() => void)[] = [];
  const nav = [...body.querySelectorAll("nav")].find((el) => {
    const links = [...el.querySelectorAll("a")];
    return links.length >= 3 && !el.querySelector("button,input") && links.every((a) => {
      const href = a.getAttribute("href");
      return href?.startsWith("#") && root.getElementById(href.slice(1));
    });
  });
  if (nav) {
    const shell = document.createElement("div");
    shell.className = "wb-contents";
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = nav.getAttribute("aria-label") || "In this story";
    const wide = matchMedia("(min-width: 1200px)");
    const setOpen = () => { details.open = wide.matches; };
    setOpen();
    wide.addEventListener("change", setOpen);
    nav.before(shell);
    shell.append(details);
    details.append(summary, nav);
    // Close before the delegated anchor handler measures the target's position.
    const close = (e: MouseEvent) => {
      if (!wide.matches && (e.target as Element).closest("a")) details.open = false;
    };
    nav.addEventListener("click", close);
    cleanups.push(() => {
      wide.removeEventListener("change", setOpen);
      nav.removeEventListener("click", close);
      shell.replaceWith(nav);
    });
  }

  const examples = [...body.querySelectorAll<HTMLElement>("[data-cmd] code, pre > code")];
  for (const code of examples) {
    const pre = code.closest("pre");
    if (!pre || pre.closest("[data-cmd]") || pre.querySelector("button")) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wb-copy";
    button.textContent = "Copy code";
    let timer: ReturnType<typeof setTimeout>;
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(code.textContent ?? "");
        button.textContent = "Copied";
      } catch {
        button.textContent = "Select and copy manually";
      }
      clearTimeout(timer);
      timer = setTimeout(() => { button.textContent = "Copy code"; }, 2400);
    };
    pre.before(button);
    cleanups.push(() => { clearTimeout(timer); button.remove(); });
  }

  // Only load the grammars for a story that actually contains code.
  let active = true;
  if (examples.length) {
    void import("./syntax").then(({ colourCode }) => {
      if (active) examples.forEach(colourCode);
    }).catch(() => { /* Offline readers still have plain, copyable code. */ });
  }
  return () => {
    active = false;
    cleanups.forEach((cleanup) => cleanup());
  };
}
