"use client";

import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { CopyButton } from "@/components/app/copy-button";
import { DownloadMenu } from "@/components/app/download-menu";
import { Markdown } from "@/components/app/markdown";
import { Empty, Page, Panel } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useStore, type Store } from "@/lib/store";
import { STATUSES } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const bullets = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

/** Only sections that have data. */
export function buildReport({ profile, resume, github, linkedin, interviews, applications, solved }: Store): string {
  const interview = interviews.find((item) => item.summary);
  const parts: string[] = [];
  if (resume) parts.push(`## Resume: ${resume.report.overallScore} of 100\n\nChecked ${formatDate(resume.savedAt)} for ${resume.report.targetRole.name}.\n\n${bullets(Object.entries(resume.report.categoryScores).map(([name, score]) => `${name}: ${score}`))}${resume.report.recommendations.length ? `\n\n### What to change\n\n${bullets(resume.report.recommendations.map((item) => item.message))}` : ""}`);
  if (github) parts.push(`## GitHub: ${github.rating.score} of 100\n\n@${github.profile.username}, ${github.profile.ownRepos} own repositories, ${github.profile.stars} stars. Checked ${formatDate(github.analyzedAt)}.\n\n${bullets(github.rating.improvements)}`);
  if (linkedin) parts.push(`## LinkedIn: ${linkedin.report.score} of 100\n\n${bullets(linkedin.report.suggestions)}`);
  if (interview) parts.push(`## Last interview: ${interview.summary!.score} of 100\n\n${interview.role || "General"}${interview.company ? `, ${interview.company}` : ""}, ${formatDate(interview.finishedAt)}.\n\n${interview.summary!.text}\n\n${bullets(interview.summary!.improvements)}`);
  if (applications.length) parts.push(`## Applications: ${applications.length}\n\n${bullets(STATUSES.map((status) => [status, applications.filter((item) => item.status === status).length] as const).filter(([, count]) => count > 0).map(([status, count]) => `${status}: ${count}`))}`);
  if (Object.keys(solved).length) parts.push(`## Coding practice\n\n${Object.keys(solved).length} problems solved.`);
  if (!parts.length) return "";
  return [`# Career report${profile.name ? `: ${profile.name}` : ""}`, formatDate(new Date().toISOString()), ...parts].join("\n\n");
}

export default function ReportsPage() {
  const report = buildReport(useStore());
  return (
    <Page title="Report" description="Everything you have checked, in one document." actions={report && <><CopyButton text={report} /><DownloadMenu name="career-report" source={{ kind: "markdown", title: "", content: report }} /></>}>
      {report ? <Panel><Markdown>{report}</Markdown></Panel> : <Empty icon={BarChart3} title="Nothing to report yet" action={<Button asChild><Link href="/resume">Check your resume</Link></Button>}>Check your resume, GitHub or LinkedIn first.</Empty>}
    </Page>
  );
}
