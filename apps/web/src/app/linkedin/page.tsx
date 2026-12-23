"use client";

import { useState } from "react";
import { Link2, PenLine, Search } from "lucide-react";
import { CopyButton } from "@/components/app/copy-button";
import { Busy, ErrorNote, Field, Meter, Page, Panel, Score, Tabs, Tag, inputClass, textareaClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { aiSettings, api, track } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { LinkedinReport } from "@/lib/types";

export default function LinkedinPage() {
  const [tab, setTab] = useState<"profile" | "write">("profile");
  return (
    <Page title="LinkedIn" description="Check your profile text, or write a post or a message." actions={<Tabs label="LinkedIn tools" value={tab} onChange={setTab} options={[{ id: "profile", name: "Check profile" }, { id: "write", name: "Write" }]} />}>
      {tab === "profile" ? <Profile /> : <Writer />}
    </Page>
  );
}

function Profile() {
  const { linkedin, setLinkedin, profile } = useStore();
  const [text, setText] = useState("");
  const [role, setRole] = useState(profile.targetRole);
  const { busy, error, run } = useRequest();
  const check = (ai: boolean) =>
    run(ai ? "Writing new text" : "Checking", async (signal) => {
      const data = await api<Omit<LinkedinReport, "analyzedAt">>("/api/linkedin/analyze", { signal, body: { text, targetRole: role, ai, settings: aiSettings() } });
      setLinkedin({ ...data, analyzedAt: new Date().toISOString() });
      track("linkedin_analyzed");
    });

  return (
    <div className="space-y-4">
      <Panel>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void check(false); }}>
          <Field label="Your LinkedIn text" hint="Open your profile, select everything, copy it and paste it here. LinkedIn does not let other sites read profiles."><textarea className={textareaClass} rows={8} value={text} onChange={(event) => setText(event.target.value)} placeholder={"Headline: ...\nAbout\n...\nExperience\n..."} /></Field>
          <Field label="Role you want" className="max-w-md"><input className={inputClass} value={role} onChange={(event) => setRole(event.target.value)} placeholder="Backend engineer" /></Field>
          <div className="flex flex-wrap gap-2"><Button disabled={text.trim().length < 20 || Boolean(busy)}><Search aria-hidden /> Check</Button><Button type="button" variant="outline" disabled={text.trim().length < 20 || Boolean(busy)} onClick={() => void check(true)}><PenLine aria-hidden /> Check and rewrite with AI</Button></div>
        </form>
      </Panel>
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>
      {linkedin && (
        <>
          <Panel><Score value={linkedin.report.score} /><div className="mt-5 grid gap-4 sm:grid-cols-2">{Object.entries(linkedin.report.categoryScores).map(([name, value]) => <Meter key={name} label={name} value={value} />)}</div></Panel>
          <Panel title="What to change"><ul className="list-disc space-y-2 pl-5 text-sm">{linkedin.report.suggestions.map((item) => <li key={item}>{item}</li>)}</ul></Panel>
          <Panel title="Headlines" description="Fill each [placeholder] before you use one."><ul className="space-y-2">{(linkedin.rewrite?.headlines ?? linkedin.report.headlineRewrites).map((item) => <li key={item} className="flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3"><span className="min-w-0 flex-1 basis-60 text-sm">{item}</span><CopyButton text={item} /></li>)}</ul></Panel>
          {linkedin.rewrite && <Panel title="About section" actions={<CopyButton text={linkedin.rewrite.about} />}><p className="whitespace-pre-line text-sm leading-relaxed">{linkedin.rewrite.about}</p></Panel>}
          <Panel title="Skills found"><div className="flex flex-wrap gap-2">{linkedin.report.matchedKeywords.map((skill) => <Tag key={skill} tone="good">{skill}</Tag>)}{linkedin.report.missingKeywords.slice(0, 8).map((skill) => <Tag key={skill}>Missing: {skill}</Tag>)}</div></Panel>
        </>
      )}
    </div>
  );
}

const KINDS = { post: ["Post", "What happened, what you learned, and one number"], comment: ["Comment", "The post you are answering, and your point"], recruiter: ["Reply to a recruiter", "Paste their message, and say what you want to know"], referral: ["Ask for a referral", "Who they are, the job, and why you fit"], thanks: ["Thank-you note", "Who you met, and what you talked about"] } as const;

function Writer() {
  const [kind, setKind] = useState<keyof typeof KINDS>("post");
  const [notes, setNotes] = useState("");
  const [tone, setTone] = useState("plain");
  const [text, setText] = useState("");
  const { busy, error, run } = useRequest();
  return (
    <div className="space-y-4">
      <Panel>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void run("Writing", async (signal) => setText((await api<{ text: string }>("/api/linkedin/write", { signal, body: { kind, notes, tone, settings: aiSettings() } })).text)); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Write a"><select className={inputClass} value={kind} onChange={(event) => setKind(event.target.value as keyof typeof KINDS)}>{Object.entries(KINDS).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Tone"><select className={inputClass} value={tone} onChange={(event) => setTone(event.target.value)}><option value="plain">Plain</option><option value="warm">Warm</option><option value="direct">Direct</option></select></Field>
          </div>
          <Field label="Your notes"><textarea className={textareaClass} rows={6} required minLength={10} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={KINDS[kind][1]} /></Field>
          <Button disabled={notes.trim().length < 10 || Boolean(busy)}><Link2 aria-hidden /> Write</Button>
        </form>
      </Panel>
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>
      {text && <Panel title="Draft" description={`${text.length} characters`} actions={<CopyButton text={text} />}><textarea aria-label="Draft" className={textareaClass} rows={12} value={text} onChange={(event) => setText(event.target.value)} /></Panel>}
    </div>
  );
}
