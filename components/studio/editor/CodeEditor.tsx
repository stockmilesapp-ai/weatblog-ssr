"use client";

import { useEffect, useRef } from "react";
import MonacoEditor, { type OnMount } from "@monaco-editor/react";
import { useTheme } from "@/components/Appearance";
import { monaco, setupMonaco } from "./monacoSetup";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** ⌘S / Ctrl+S inside the editor (Monaco keeps those keys to itself) */
  onSave?: () => void;
  /** The Monaco editor, once it's ready: for putting text at the cursor */
  onReady?: (editor: CodeEditorInstance) => void;
};

export type CodeEditorInstance = Parameters<OnMount>[0];

/** A VS Code-like HTML editor: Emmet, Tailwind class suggestions, a class's CSS on hover */
export function CodeEditor({ value, onChange, onSave, onReady }: Props) {
  // The newest onSave, without re-adding the action on every render
  const theme = useTheme();
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);

  const handleMount: OnMount = (editor) => {
    editor.addAction({
      id: "weatblog.save",
      label: "Save post",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => saveRef.current?.(),
    });
    onReady?.(editor);
  };

  return (
    <MonacoEditor
      language="html"
      value={value}
      theme={theme === "night" ? "vs-dark" : "vs"}
      beforeMount={() => setupMonaco()}
      onMount={handleMount}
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
