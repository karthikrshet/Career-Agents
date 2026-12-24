"use client";

import { useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { Link2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Busy, ErrorNote, Field, Tabs, inputClass, textareaClass } from "@/components/app/page";
import { useRequest } from "@/hooks/use-request";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const MAX = 4 * 1024 * 1024;
const ACCEPT = { "application/pdf": [".pdf"], "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"], "text/plain": [".txt"], "text/markdown": [".md"] };

/** Takes a file, a public link or pasted text, and hands over plain text. */
export function ResumeInput({ onText, submitLabel = "Continue" }: { onText: (text: string, fileName: string) => void | Promise<void>; submitLabel?: string }) {
  const [mode, setMode] = useState<"file" | "text" | "link">("file");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const { busy, error, setError, run } = useRequest();

  const upload = (file: File) =>
    run("Reading the file", async (signal) => {
      const form = new FormData();
      form.append("file", file);
      const data = await api<{ text: string }>("/api/parse-file", { body: form, signal });
      await onText(data.text, file.name);
    });
  const reject = ([{ errors }]: FileRejection[]) => setError(errors[0]?.code === "file-too-large" ? "The file is larger than 4 MB." : "Use a PDF, DOCX, TXT or Markdown file.");
  const { getRootProps, getInputProps, isDragActive } = useDropzone({ accept: ACCEPT, maxSize: MAX, multiple: false, disabled: Boolean(busy), onDropAccepted: ([file]) => void upload(file), onDropRejected: reject });

  return (
    <div className="space-y-4">
      <Tabs label="How to add your resume" value={mode} onChange={setMode} options={[{ id: "file", name: "Upload a file" }, { id: "text", name: "Paste text" }, { id: "link", name: "From a link" }]} />
      {mode === "file" && (
        <div {...getRootProps()} className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-12 text-center hover:border-primary/60", isDragActive && "border-primary bg-primary/5")}>
          <input {...getInputProps({ "aria-label": "Resume file" })} />
          <Upload className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">Choose your resume, or drop it here</p>
          <p className="text-sm text-muted-foreground">PDF, DOCX, TXT or Markdown, up to 4 MB. The file is read and not kept.</p>
        </div>
      )}
      {mode === "text" && (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void run("Working", async () => onText(text, "Pasted resume")); }}>
          <Field label="Resume text"><textarea className={textareaClass} rows={12} value={text} onChange={(event) => setText(event.target.value)} placeholder="Paste everything, with headings and bullet points" /></Field>
          <Button disabled={text.trim().length < 30 || Boolean(busy)}>{submitLabel}</Button>
        </form>
      )}
      {mode === "link" && (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void run("Reading the link", async (signal) => { const data = await api<{ text: string; fileName: string }>("/api/parse-file/url", { body: { url: url.trim() }, signal }); await onText(data.text, data.fileName); }); }}>
          <Field label="Public link" hint="A PDF, a web page, or a Google Doc shared with anyone who has the link."><input className={inputClass} type="url" required value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" /></Field>
          <Button disabled={!url.trim() || Boolean(busy)}><Link2 aria-hidden /> {submitLabel}</Button>
        </form>
      )}
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
