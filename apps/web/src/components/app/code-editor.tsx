"use client";

import { useMemo } from "react";
import CodeMirror, { keymap, Prec } from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { useStore } from "@/lib/store";

const languages: Record<string, () => ReturnType<typeof javascript>> = { javascript: () => javascript(), typescript: () => javascript({ typescript: true }), python, java, kotlin: java, csharp: java, cpp, c: cpp, rust: cpp, go: cpp };

export default function CodeEditor({ value, language, onChange, onRun }: { value: string; language: string; onChange: (value: string) => void; onRun: () => void }) {
  const theme = useStore((state) => state.theme);
  const light = theme === "light" || (theme === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  const extensions = useMemo(() => [
    languages[language]?.() ?? [],
    Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => { onRun(); return true; } }])),
  ], [language, onRun]);
  return <CodeMirror aria-label="Code" value={value} onChange={onChange} theme={light ? "light" : "dark"} extensions={extensions} height="26rem" className="overflow-hidden rounded-lg border text-sm" basicSetup={{ autocompletion: true, tabSize: 2 }} indentWithTab={false} />;
}
