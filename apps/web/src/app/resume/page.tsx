"use client";

import { useState } from "react";
import { ArrowRight, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { CopyButton } from "@/components/app/copy-button";
import { DownloadMenu } from "@/components/app/download-menu";
import { Busy, ErrorNote, Field, Meter, Page, Panel, Score, Tabs, Tag, inputClass, textareaClass } from "@/components/app/page";
import { ResumeInput } from "@/components/resume/resume-input";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { aiSettings, api, track } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { useStore } from "@/lib/store";
import type { ResumeData, ResumeReport, SavedResume } from "@/lib/types";

export default function ResumePage() {
  return <Page title="Resume" description="Check it, fix it, match it to a job and export it."><Resume /></Page>;
}

interface Rewrite {
  resume: ResumeData;
  changes: string[];
  newNumbers: string[];
  before: number;
  after: number;
}

function Resume() {
  const { resume, setResume, profile } = useStore();
  const [role, setRole] = useState(resume?.targetRole || ROLES.find((item) => item.name.toLowerCase() === profile.targetRole.toLowerCase())?.id || "software-engineer");
  const [job, setJob] = useState(resume?.jobDescription || "");
  const [tab, setTab] = useState<"changes" | "bullets" | "job" | "rewrite" | "text">("changes");
  const [rewrite, setRewrite] = useState<Rewrite | null>(null);
  const [text, setText] = useState(resume?.text || "");
  const { busy, error, run } = useRequest();

  const check = async (content: string, fileName: string) => {
    const report = await api<ResumeReport>("/api/resume/evaluate", { body: { text: content, targetRole: role, jobDescription: job } });
    const saved: SavedResume = { text: content, fileName, targetRole: role, jobDescription: job, report, savedAt: new Date().toISOString() };
    setResume(saved);
    setText(content);
    track("resume_analyzed");
  };

  const options = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Role you want"><select className={inputClass} value={role} onChange={(event) => setRole(event.target.value)}>{ROLES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Job description (optional)" hint="With one, the score uses the skills this job names."><textarea className={textareaClass} rows={3} value={job} onChange={(event) => setJob(event.target.value)} /></Field>
    </div>
  );

  if (!resume) return <Panel><div className="space-y-6">{options}<ResumeInput onText={check} submitLabel="Check my resume" /></div></Panel>;

  const { report } = resume;
  const changed = role !== resume.targetRole || job !== resume.jobDescription || text !== resume.text;
  const fileName = (report.resume.header.name || "resume").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-");

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Score value={report.overallScore} />
            <p className="mt-2 text-sm text-muted-foreground">{resume.fileName}, for {report.targetRole.name}{report.jobMatch?.score != null && `. Matches ${report.jobMatch.score}% of the job's skills`}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <DownloadMenu source={{ kind: "resume", resume: report.resume }} name={fileName} />
            <Button size="sm" variant="outline" onClick={() => { setResume(null); setRewrite(null); setText(""); }}><Trash2 aria-hidden /> Use another resume</Button>
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(report.categoryScores).map(([name, value]) => <Meter key={name} label={name} value={value} />)}</div>
        <p className="mt-4 text-xs text-muted-foreground">The score comes from fixed checks on your text. Employers use different systems, so treat it as a checklist.</p>
      </Panel>

      <Panel title="Role and job">
        {options}
        <Button className="mt-4" disabled={!changed || Boolean(busy)} onClick={() => void run("Checking", () => check(text, resume.fileName))}><RefreshCw aria-hidden /> Check again</Button>
      </Panel>

      <Tabs label="Resume results" value={tab} onChange={setTab} options={[{ id: "changes", name: "What to change" }, { id: "bullets", name: `Bullets (${report.weakBullets.length})` }, { id: "job", name: "Skills" }, { id: "rewrite", name: "Rewrite with AI" }, { id: "text", name: "Edit text" }]} />
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>

      {tab === "changes" && (
        <Panel title="What to change">
          {report.recommendations.length === 0 ? <p className="text-sm text-muted-foreground">Nothing stands out. Compare it with a job description next.</p> : (
            <ul className="space-y-3">{report.recommendations.map((item) => <li key={item.message} className="flex items-start gap-3"><Tag tone={item.priority === "high" ? "bad" : item.priority === "medium" ? "warn" : "plain"}>{item.priority}</Tag><span>{item.message}</span></li>)}</ul>
          )}
        </Panel>
      )}

      {tab === "bullets" && (
        <Panel title="Bullets to improve" description={`${report.bulletStats.withNumbers} of ${report.bulletStats.total} show a number, ${report.bulletStats.withVerbs} start with an action verb. Fill each [placeholder] with a real figure.`}>
          {report.weakBullets.length === 0 ? <p className="text-sm text-muted-foreground">Your bullets already name an action and a result.</p> : (
            <ul className="divide-y">{report.weakBullets.map((bullet) => (
              <li key={bullet.original} className="space-y-2 py-4 first:pt-0 last:pb-0">
                <p>{bullet.original}</p>
                <p className="text-sm text-muted-foreground">{bullet.issues.map((issue) => issue.message).join(" ")}</p>
                <div className="flex flex-wrap items-start gap-3 rounded-lg bg-muted p-3"><p className="min-w-0 flex-1 text-sm">{bullet.suggestion}</p><CopyButton text={bullet.suggestion} /></div>
              </li>
            ))}</ul>
          )}
        </Panel>
      )}

      {tab === "job" && (
        <Panel title={report.jobMatch ? "Skills this job names" : `Skills often asked for: ${report.targetRole.name}`}>
          {report.jobMatch ? (
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-4 font-medium">Skill</th><th className="py-2 pr-4 font-medium">In the job</th><th className="py-2 font-medium">On your resume</th></tr></thead>
              <tbody>{report.jobMatch.skills.map((item) => <tr key={item.skill} className="border-b last:border-0"><td className="py-2 pr-4 font-medium">{item.skill}</td><td className="py-2 pr-4">{item.required ? "Required" : "Nice to have"}</td><td className="py-2">{item.evidence === "stated" ? <Tag tone="good">Yes, {item.mentionsInResume}×</Tag> : item.evidence === "implied" ? <Tag tone="warn">Implied, name it</Tag> : <Tag tone="bad">Missing</Tag>}</td></tr>)}</tbody></table>
              {report.jobMatch.skills.length === 0 && <p className="py-4 text-muted-foreground">The description names no skill we recognise, so there is no match score.</p>}
              {report.jobMatch.minYears && <p className="mt-3 text-sm">Asks for {report.jobMatch.minYears}+ years of experience.</p>}</div>
          ) : (
            <div className="space-y-4">
              <SkillRow title="On your resume" skills={report.matchedKeywords} tone="good" />
              <SkillRow title="Not on your resume. Add only what you have used." skills={report.missingKeywords} tone="plain" />
            </div>
          )}
        </Panel>
      )}

      {tab === "rewrite" && (
        <Panel title="Rewrite with AI" description="Keeps your employers, titles and dates. Facts it does not know become [placeholders]." actions={<Button disabled={Boolean(busy)} onClick={() => void run("Rewriting, this can take a minute", async (signal) => { setRewrite(await api<Rewrite>("/api/resume/rewrite", { body: { text: resume.text, targetRole: report.targetRole.name, jobDescription: job, settings: aiSettings() }, signal })); })}><Sparkles aria-hidden /> {rewrite ? "Rewrite again" : "Rewrite"}</Button>}>
          {rewrite && (
            <div className="space-y-5">
              <p className="flex items-center gap-3"><Score size="sm" value={rewrite.before} label="before" /> <ArrowRight className="size-4" aria-hidden /> <Score size="sm" value={rewrite.after} label="after" /></p>
              {rewrite.newNumbers.length > 0 && <ErrorNote>These numbers were not in your resume: {rewrite.newNumbers.join(", ")}. Check each one, and remove what is not true.</ErrorNote>}
              <ul className="list-disc space-y-1 pl-5 text-sm">{rewrite.changes.map((item) => <li key={item}>{item}</li>)}</ul>
              <ResumeView resume={rewrite.resume} />
              <DownloadMenu source={{ kind: "resume", resume: rewrite.resume }} name={`${fileName}-new`} label="Download this version" />
            </div>
          )}
        </Panel>
      )}

      {tab === "text" && (
        <Panel title="Edit text" description="Change the text, then check it again."><textarea aria-label="Resume text" className={textareaClass} rows={22} value={text} onChange={(event) => setText(event.target.value)} /></Panel>
      )}
    </div>
  );
}

function SkillRow({ title, skills, tone }: { title: string; skills: string[]; tone: "good" | "plain" }) {
  return <div><p className="mb-2 text-sm text-muted-foreground">{title}</p><div className="flex flex-wrap gap-2">{skills.length ? skills.map((skill) => <Tag key={skill} tone={tone}>{skill}</Tag>) : <span className="text-sm">None</span>}</div></div>;
}

function ResumeView({ resume }: { resume: ResumeData }) {
  const blocks = [
    ...resume.experience.map((job) => ({ group: "Experience", title: [job.role, job.company].filter(Boolean).join(", "), right: job.duration, bullets: job.bullets })),
    ...resume.projects.map((project) => ({ group: "Projects", title: project.name, right: project.tech_stack, bullets: project.bullets })),
    ...resume.education.map((item) => ({ group: "Education", title: [item.degree, item.institution].filter(Boolean).join(", "), right: item.duration, bullets: [] as string[] })),
  ];
  return (
    <article className="space-y-4 rounded-lg border bg-background p-4 sm:p-6">
      <header><h3 className="text-xl font-bold">{resume.header.name || "[Your name]"}</h3><p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{[resume.header.email, resume.header.phone, resume.header.linkedin, resume.header.github, resume.header.website].filter(Boolean).join(" | ")}</p></header>
      {resume.summary && <p>{resume.summary}</p>}
      {resume.skills.length > 0 && <p><strong>Skills:</strong> {resume.skills.join(", ")}</p>}
      {blocks.map((block, index) => (
        <section key={`${block.group}-${index}`}>
          {blocks[index - 1]?.group !== block.group && <h4 className="mb-2 border-b pb-1 font-semibold">{block.group}</h4>}
          <p className="flex flex-wrap justify-between gap-x-4"><strong className="font-medium">{block.title}</strong><span className="text-sm text-muted-foreground">{block.right}</span></p>
          <ul className="list-disc space-y-1 pl-5">{block.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
        </section>
      ))}
    </article>
  );
}
