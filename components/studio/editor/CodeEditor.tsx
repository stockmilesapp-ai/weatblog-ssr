"use client";

import MonacoEditor from "@monaco-editor/react";
import { setupMonaco } from "./monacoSetup";

/** A VS Code-like HTML editor: Emmet, Tailwind class suggestions, a class's CSS on hover */
export function CodeEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <MonacoEditor
      language="html"
      value={value}
      theme="vs"
      beforeMount={() => setupMonaco()}
      onChange={(next) => onChange(next ?? "")}
      loading={<p className="p-4 text-sm text-muted">Loading editor…</p>}
      options={{
        fontSize: 13,
        tabSize: 2,
        wordWrap: "on",
        minimap: { enabled: false },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        formatOnPaste: false,
        quickSuggestions: { other: true, comments: false, strings: true },
        suggest: { showWords: false },
        linkedEditing: true,
        stickyScroll: { enabled: true },
        bracketPairColorization: { enabled: true },
      }}
    />
  );
}
