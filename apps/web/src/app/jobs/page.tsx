"use client";

import { useState } from "react";
import { Briefcase, ExternalLink, Kanban, Search } from "lucide-react";
import { toast } from "sonner";
import { Busy, Empty, ErrorNote, Field, Page, Panel, Tag, inputClass } from "@/components/app/page";
import { TailorPanel } from "@/components/jobs/tailor-panel";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { api, track } from "@/lib/api";
import { EXTERNAL } from "@/lib/nav";
import { useStore } from "@/lib/store";
import type { JobListing } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

interface Result {
  jobs: JobListing[];
  total: number;
  sources: { source: string; ok: boolean; count: number; error?: string }[];
}

const BOARDS = ["greenhouse", "lever", "ashby", "workable", "smartrecruiters"];

export default function JobsPage() {
  return <Page wide title="Find jobs" description="Live openings from public job boards and company career pages."><Jobs /></Page>;
}

function Jobs() {
  const { resume, profile } = useStore();
  const [query, setQuery] = useState(profile.targetRole);
  const [location, setLocation] = useState("");
  const [remote, setRemote] = useState(false);
  const [days, setDays] = useState(0);
  const [board, setBoard] = useState("");
  const [source, setSource] = useState("greenhouse");
  const [result, setResult] = useState<Result | null>(null);
  const [openId, setOpenId] = useState("");
  const { busy, error, run } = useRequest();

  const search = () =>
    run("Searching the job boards", async (signal) => {
      const data = await api<Result>("/api/jobs", { signal, body: { query, location, remote, maxAgeDays: days, boards: board.trim() ? [{ source, board: board.trim() }] : [], resumeText: resume?.text ?? "" } });
      setResult(data);
      setOpenId(data.jobs[0]?.id ?? "");
      track("job_search");
    });
  const failed = result?.sources.filter((item) => !item.ok) ?? [];
  const selected = result?.jobs.find((job) => job.id === openId);

  return (
    <div className="space-y-4">
      <Panel>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void search(); }}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Job title or skill"><input className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Backend engineer" /></Field>
            <Field label="Place"><input className={inputClass} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Any" /></Field>
            <Field label="Posted"><select className={inputClass} value={days} onChange={(event) => setDays(Number(event.target.value))}><option value={0}>Any time</option><option value={3}>Last 3 days</option><option value={7}>Last week</option><option value={30}>Last month</option></select></Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={remote} onChange={(event) => setRemote(event.target.checked)} /> Remote only</label>
          </div>
          <details><summary className="cursor-pointer text-sm text-muted-foreground">Add a company career page</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2"><Field label="Career page system"><select className={cn(inputClass, "capitalize")} value={source} onChange={(event) => setSource(event.target.value)}>{BOARDS.map((name) => <option key={name}>{name}</option>)}</select></Field><Field label="Company name in the page address" hint="For jobs.lever.co/netflix this is netflix."><input className={inputClass} value={board} onChange={(event) => setBoard(event.target.value)} pattern="[\w.\-]{1,80}" /></Field></div>
          </details>
          <div className="flex flex-wrap items-center gap-3"><Button disabled={Boolean(busy) || (!query.trim() && !board.trim())}><Search aria-hidden /> Search</Button><p className="text-sm text-muted-foreground">{resume ? "Ranked by how many of the job's skills your resume shows." : "Add your resume to see how well each job fits."}</p></div>
        </form>
      </Panel>
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>
      {failed.length > 0 && <p className="text-sm text-muted-foreground">No answer from {failed.map((item) => item.source).join(", ")}. Search again to retry.</p>}
      {result && result.jobs.length === 0 && <Empty icon={Briefcase} title="No openings match">Try fewer words, any place, or a longer time.</Empty>}
      {result && result.jobs.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <ul className="space-y-2" aria-label={`${result.total} openings`}>
            {result.jobs.map((job) => (
              <li key={job.id}>
                <button type="button" aria-expanded={job.id === openId} onClick={() => setOpenId(job.id === openId ? "" : job.id)} className={cn("w-full rounded-xl border bg-card p-4 text-left hover:border-primary/50", job.id === openId && "border-primary")}>
                  <span className="flex items-start justify-between gap-3"><span className="font-medium">{job.title}</span>{job.match && <Tag tone={job.match.score >= 60 ? "good" : job.match.score >= 35 ? "warn" : "plain"}>{job.match.score}% match</Tag>}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{[job.company, job.location || (job.remote ? "Remote" : ""), job.postedAt && timeAgo(job.postedAt)].filter(Boolean).join(" · ")}</span>
                  {job.salary && <span className="mt-1 block text-sm">{job.salary}</span>}
                </button>
                {job.id === openId && <div className="mt-2 lg:hidden"><JobDetails job={job} /></div>}
              </li>
            ))}
          </ul>
          <div className="sticky top-20 hidden lg:block">{selected && <JobDetails key={selected.id} job={selected} />}</div>
        </div>
      )}
      {!result && !busy && !error && <Empty icon={Briefcase} title="Search to see live openings">Results come straight from Remotive, Arbeitnow, RemoteOK, Himalayas and the career pages you add.</Empty>}
    </div>
  );
}

function JobDetails({ job }: { job: JobListing }) {
  const { applications, saveApplication, resume } = useStore();
  const saved = applications.find((item) => item.url === job.url);
  return (
    <Panel className="lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
      <div className="space-y-4">
        <div><h2 className="text-lg font-semibold">{job.title}</h2><p className="text-sm text-muted-foreground">{[job.company, job.location, job.employmentType, job.salary].filter(Boolean).join(" · ")}</p></div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm"><a href={job.url} {...EXTERNAL}><ExternalLink aria-hidden /> Open posting</a></Button>
          <Button size="sm" variant="outline" disabled={Boolean(saved)} onClick={() => { saveApplication({ company: job.company, role: job.title, url: job.url, location: job.location, salary: job.salary ?? "", status: "Wishlist" }); toast.success("Saved to Applications"); }}><Kanban aria-hidden /> {saved ? `Saved (${saved.status})` : "Save"}</Button>
        </div>
        {job.match && <div className="space-y-2 text-sm"><p><span className="text-muted-foreground">On your resume: </span>{job.match.matched.join(", ") || "none of the skills"}</p><p><span className="text-muted-foreground">Missing: </span>{job.match.missing.join(", ") || "nothing"}</p></div>}
        {!job.match && job.skills.length > 0 && <div className="flex flex-wrap gap-2">{job.skills.slice(0, 12).map((skill) => <Tag key={skill}>{skill}</Tag>)}</div>}
        {resume && <TailorPanel company={job.company} role={job.title} jobDescription={job.description} />}
        <div className="whitespace-pre-line border-t pt-4 text-sm leading-relaxed [overflow-wrap:anywhere]">{job.description || "The job board gives no description. Open the posting to read it."}</div>
      </div>
    </Panel>
  );
}
