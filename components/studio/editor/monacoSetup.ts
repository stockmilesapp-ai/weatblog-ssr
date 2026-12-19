// Monaco from our own bundle, not a CDN: no outside script, and it works offline. Emmet and
// Tailwind class suggestions on top. Ported from the old app (features/code-editor/monacoSetup.ts).
// This file loads only on the studio's edit page.
import { loader } from "@monaco-editor/react";
import { emmetHTML } from "emmet-monaco-es";
import { designSystemFor } from "@/lib/studio/tailwindEngine";
import * as monaco from "./monacoLean";

declare global {
  interface Window {
    MonacoEnvironment?: { getWorker(id: string, label: string): Worker };
  }
}

// Turbopack bundles a worker from `new Worker(new URL(…, import.meta.url))`
self.MonacoEnvironment = {
  getWorker(_id: string, label: string) {
    if (label === "html" || label === "handlebars" || label === "razor") {
      return new Worker(new URL("monaco-editor/language/html/html.worker.js", import.meta.url), { type: "module" });
    }
    if (label === "css" || label === "scss" || label === "less") {
      return new Worker(new URL("monaco-editor/language/css/css.worker.js", import.meta.url), { type: "module" });
    }
    return new Worker(new URL("monaco-editor/editor/editor.worker.js", import.meta.url), { type: "module" });
  },
};

loader.config({ monaco });

let ready = false;
// Suggestions need the post's own @theme too (its colours, fonts)
let currentStyles = "";

export function setTailwindStyles(styles: string) {
  currentStyles = styles;
}

export function setupMonaco() {
  if (ready) return;
  ready = true;
  // emmet asks for the full monaco type; the html part it uses is the same in the lean build.
  // "standard" reads tokens from the model: the default ("monarch") reads the tokenizer's saved
  // state, which can be missing just after an edit and then throws ("reading 'clone'").
  emmetHTML(monaco as unknown as Parameters<typeof emmetHTML>[0], ["html"], { tokenizer: "standard" });
  registerTailwind();
}

// ---------- Tailwind suggestions (from the v4 design system) ----------

const CLASS_ATTR = /\bclass(?:Name)?\s*=\s*["']([^"']*)$/;

function classContext(model: monaco.editor.ITextModel, position: monaco.Position) {
  const offset = model.getOffsetAt(position);
  const before = model.getValueInRange(
    monaco.Range.fromPositions(model.getPositionAt(Math.max(0, offset - 3000)), position),
  );
  const match = before.match(CLASS_ATTR);
  if (!match) return null;
  return { token: match[1].split(/\s+/).pop() ?? "" };
}

const indexes = new Map<string, Promise<string[]>>();

function classNames(styles: string) {
  let names = indexes.get(styles);
  if (!names) {
    names = designSystemFor(styles).then((ds) => ds.getClassList().map(([name]) => name));
    if (indexes.size > 3) indexes.delete(indexes.keys().next().value!);
    indexes.set(styles, names);
  }
  return names;
}

async function cssFor(className: string) {
  const ds = await designSystemFor(currentStyles);
  return ds.candidatesToCss([className])[0];
}

function registerTailwind() {
  monaco.languages.registerCompletionItemProvider("html", {
    triggerCharacters: ['"', "'", " ", "-", ":"],
    async provideCompletionItems(model, position) {
      const ctx = classContext(model, position);
      if (!ctx) return { suggestions: [] };

      // sm:hover:bg-gold → variants "sm:hover:" and base "bg-gold"
      const cut = ctx.token.lastIndexOf(":") + 1;
      const variants = ctx.token.slice(0, cut);
      const base = ctx.token.slice(cut);
      const names = await classNames(currentStyles);

      const range = new monaco.Range(
        position.lineNumber,
        position.column - ctx.token.length,
        position.lineNumber,
        position.column,
      );
      const matches = base ? names.filter((n) => n.startsWith(base)).slice(0, 400) : names.slice(0, 200);

      return {
        incomplete: true,
        suggestions: matches.map((name, i) => ({
          label: variants + name,
          kind: monaco.languages.CompletionItemKind.Constant,
          insertText: variants + name,
          filterText: variants + name,
          sortText: String(i).padStart(5, "0"),
          range,
        })),
      };
    },
    async resolveCompletionItem(item) {
      const label = typeof item.label === "string" ? item.label : item.label.label;
      const css = await cssFor(label);
      if (css) item.documentation = { value: "```css\n" + css + "\n```" };
      return item;
    },
  });

  // A class under the mouse shows its CSS
  monaco.languages.registerHoverProvider("html", {
    async provideHover(model, position) {
      const line = model.getLineContent(position.lineNumber);
      const left = line.slice(0, position.column - 1).match(/[^\s"']*$/)?.[0] ?? "";
      const right = line.slice(position.column - 1).match(/^[^\s"']*/)?.[0] ?? "";
      const word = left + right;
      if (!word) return null;
      if (!classContext(model, new monaco.Position(position.lineNumber, position.column - left.length))) return null;
      const css = await cssFor(word);
      if (!css) return null;
      return {
        range: new monaco.Range(
          position.lineNumber,
          position.column - left.length,
          position.lineNumber,
          position.column + right.length,
        ),
        contents: [{ value: "```css\n" + css + "\n```" }],
      };
    },
  });
}

export { monaco };
