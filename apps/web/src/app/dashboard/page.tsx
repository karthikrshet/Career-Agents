"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, GitBranch, Link2, Mic } from "lucide-react";
import { Meter, Page, Panel, Score } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { ACTIVE_STATUSES, useStore } from "@/lib/store";
import { STATUSES } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

const DAY = 86_400_000;

export default function DashboardPage() {
  return <Page title="Dashboard" description="What you have done, and what to do next."><Dashboard /></Page>;
}

function Dashboard() {
  const { resume, github, linkedin, interviews, applications, activity, solved } = useStore();
  const interview = interviews.find((item) => item.summary);
  const checks = [
    { name: "Resume", href: "/resume", icon: FileText, score: resume?.report.overallScore, action: "Check your resume", at: resume?.savedAt },
    { name: "GitHub", href: "/github", icon: GitBranch, score: github?.rating.score, action: "Check your GitHub profile", at: github?.analyzedAt },
    { name: "LinkedIn", href: "/linkedin", icon: Link2, score: linkedin?.report.score, action: "Check your LinkedIn profile", at: linkedin?.analyzedAt },
    { name: "Interview", href: "/interview", icon: Mic, score: interview?.summary?.score, action: "Do a mock interview", at: interview?.finishedAt },
  ];
  const [now] = useState(() => Date.now());
  const waiting = applications.filter((item) => ["Applied", "OA", "Phone Screen"].includes(item.status) && now - Date.parse(item.lastUpdated) > 7 * DAY);
  const saved = applications.filter((item) => item.status === "Wishlist");
  const upcoming = applications.filter((item) => ["Phone Screen", "Onsite"].includes(item.status));

  const next: { text: string; href: string }[] = [
    ...checks.filter((check) => check.score === undefined).slice(0, 2).map((check) => ({ text: check.action, href: check.href })),
    ...upcoming.slice(0, 2).map((item) => ({ text: `Prepare for ${item.company}: ${item.role}`, href: "/interview" })),
    ...waiting.slice(0, 3).map((item) => ({ text: `Follow up with ${item.company} (no change for ${Math.floor((now - Date.parse(item.lastUpdated)) / DAY)} days)`, href: "/tracker" })),
    ...saved.slice(0, 2).map((item) => ({ text: `Apply or remove: ${item.role} at ${item.company}`, href: "/tracker" })),
    ...(resume?.report.recommendations.filter((item) => item.priority === "high").slice(0, 2).map((item) => ({ text: item.message, href: "/resume" })) ?? []),
    ...(applications.length === 0 ? [{ text: "Find a job to apply for", href: "/jobs" }] : []),
  ].slice(0, 6);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
        {checks.map(({ name, href, icon: Icon, score, action, at }) => (
          <Link key={name} href={href} className="group rounded-xl border bg-card p-4 hover:border-primary/50 sm:p-5">
            <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" aria-hidden /> {name}</p>
            {score === undefined ? <p className="flex items-center gap-2 font-medium">{action} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></p> : <><Score value={score} /><p className="mt-2 text-xs text-muted-foreground">Checked {timeAgo(at!)}</p></>}
          </Link>
        ))}
        <Panel title="Applications" className="sm:col-span-2" actions={<Button asChild variant="outline" size="sm"><Link href="/tracker">Open</Link></Button>}>
          {applications.length === 0 ? <p className="text-sm text-muted-foreground">Save a job from Find jobs, or add one yourself.</p> : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">{applications.filter((item) => ACTIVE_STATUSES.includes(item.status)).length} active of {applications.length}</p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
                {STATUSES.map((status) => <div key={status} className="flex justify-between gap-2"><dt className="text-muted-foreground">{status}</dt><dd className="font-medium tabular-nums">{applications.filter((item) => item.status === status).length}</dd></div>)}
              </dl>
            </>
          )}
        </Panel>
        {resume && <Panel title="Resume by area" className="sm:col-span-2"><div className="grid gap-4 sm:grid-cols-2">{Object.entries(resume.report.categoryScores).map(([name, value]) => <Meter key={name} label={name} value={value} />)}</div></Panel>}
      </div>
      <div className="space-y-4">
        <Panel title="Do next">
          {next.length === 0 ? <p className="text-sm text-muted-foreground">Nothing is waiting for you.</p> : (
            <ul className="-mx-2 space-y-1">{next.map((item) => <li key={item.text}><Link href={item.href} className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-secondary"><span>{item.text}</span><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}</ul>
          )}
        </Panel>
        <Panel title="Recent activity">
          {activity.length === 0 ? <p className="text-sm text-muted-foreground">Your checks and applications show up here.</p> : (
            <ul className="space-y-3 text-sm">{activity.slice(0, 8).map((item) => <li key={item.id}><Link href={item.href} className="font-medium hover:underline">{item.title}</Link><p className="text-muted-foreground">{item.detail} · {timeAgo(item.at)}</p></li>)}</ul>
          )}
          {Object.keys(solved).length > 0 && <p className="mt-4 border-t pt-3 text-sm text-muted-foreground">{Object.keys(solved).length} coding problems solved</p>}
        </Panel>
      </div>
    </div>
  );
}
