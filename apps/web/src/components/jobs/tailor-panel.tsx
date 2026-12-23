"use client";

import { useState } from "react";
import { PenLine } from "lucide-react";
import { CopyButton } from "@/components/app/copy-button";
import { Busy, ErrorNote, textareaClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { aiSettings, api } from "@/lib/api";
import { useStore } from "@/lib/store";

const KINDS = { cover: "Cover letter", outreach: "Note to recruiter", followup: "Follow-up email" } as const;
type Kind = keyof typeof KINDS;

/** Drafts messages for one application from the saved resume. */
export function TailorPanel({ company, role, jobDescription = "", recipient = "", appliedDate = "", kinds = ["cover", "outreach"] }: { company: string; role: string; jobDescription?: string; recipient?: string; appliedDate?: string; kinds?: Kind[] }) {
  const resume = useStore((state) => state.resume);
  const [text, setText] = useState("");
  const [byAi, setByAi] = useState(false);
  const { busy, error, run } = useRequest();
  const write = (kind: Kind) =>
    run(`Writing the ${KINDS[kind].toLowerCase()}`, async (signal) => {
      const data = await api<{ text: string; ai: object | null }>("/api/jobs/tailor", { signal, body: { kind, resumeText: resume?.text, company, role, jobDescription, recipient, appliedDate, settings: aiSettings() } });
      setText(data.text);
      setByAi(Boolean(data.ai));
    });
  if (!resume) return <p className="text-sm text-muted-foreground">Add your resume to draft a letter or a message.</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">{kinds.map((kind) => <Button key={kind} type="button" size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void write(kind)}><PenLine aria-hidden /> {KINDS[kind]}</Button>)}</div>
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>
      {text && (
        <div className="space-y-2">
          <textarea aria-label="Draft" className={textareaClass} rows={Math.min(18, text.split("\n").length + 4)} value={text} onChange={(event) => setText(event.target.value)} />
          <div className="flex flex-wrap items-center gap-3"><CopyButton text={text} /><p className="text-sm text-muted-foreground">{text.length} characters. {byAi ? "Check every fact" : "Filled from your resume without AI"}, and replace each [placeholder].</p></div>
        </div>
      )}
    </div>
  );
}
