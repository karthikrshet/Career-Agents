"use client";

import { useState } from "react";
import { ExternalLink, GitBranch, Search } from "lucide-react";
import { Busy, Empty, ErrorNote, Field, Meter, Page, Panel, Score, Tag, inputClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { api, track } from "@/lib/api";
import { EXTERNAL } from "@/lib/nav";
import { useStore } from "@/lib/store";
import type { GithubReport } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export default function GithubPage() {
  return <Page title="GitHub" description="How your public profile and top repositories look to someone hiring."><Github /></Page>;
}

function Github() {
  const { github, setGithub, profile, setProfile } = useStore();
  const [username, setUsername] = useState(github?.profile.username || profile.githubUsername);
  const [token, setToken] = useState("");
  const { busy, error, run } = useRequest();
  const check = () =>
    run("Reading GitHub", async (signal) => {
      const report = await api<GithubReport>("/api/github/analyze", { body: { username, token }, signal });
      setGithub(report);
      setProfile({ githubUsername: report.profile.username });
      track("github_analyzed");
    });

  return (
    <div className="space-y-4">
      <Panel>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void check(); }}>
          <div className="flex flex-wrap items-end gap-3"><Field label="GitHub username or link" className="min-w-0 flex-1 basis-60"><input className={inputClass} required value={username} onChange={(event) => setUsername(event.target.value)} autoCapitalize="none" autoCorrect="off" /></Field><Button disabled={Boolean(busy) || !username.trim()}><Search aria-hidden /> Check</Button></div>
          <details><summary className="cursor-pointer text-sm text-muted-foreground">Use my own token</summary><Field className="mt-3" label="GitHub token" hint="Only needed when GitHub's hourly limit is used up. It needs no permissions and is not saved."><input className={inputClass} type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} /></Field></details>
        </form>
      </Panel>
      {busy && <Busy>{busy}…</Busy>}
      <ErrorNote>{error}</ErrorNote>
      {!github ? !busy && <Empty icon={GitBranch} title="Check a public profile">It reads the profile, all own repositories, and whether the top ones have a README, tests in CI and a license.</Empty> : <Report data={github} />}
    </div>
  );
}

function Report({ data: { profile, rating, analyzedAt } }: { data: GithubReport }) {
  return (
    <>
      <Panel>
        <div className="flex flex-wrap items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {profile.avatarUrl && <img src={profile.avatarUrl} alt="" width={56} height={56} className="rounded-full" />}
          <div className="min-w-0 flex-1"><h2 className="font-semibold"><a href={profile.url} {...EXTERNAL} className="hover:underline">{profile.name}</a></h2><p className="text-sm text-muted-foreground">{profile.bio || "No bio"}</p></div>
          <div><Score value={rating.score} /><p className="mt-1 text-xs text-muted-foreground">Checked {timeAgo(analyzedAt)}</p></div>
        </div>
        <dl className="my-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">{[["Own repositories", profile.ownRepos], ["Stars", profile.stars], ["Forks", profile.forks], ["Followers", profile.followers], ["Active in 90 days", profile.activeRepos]].map(([name, value]) => <div key={name}><dt className="text-muted-foreground">{name}</dt><dd className="text-xl font-semibold tabular-nums">{value.toLocaleString()}</dd></div>)}</dl>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{Object.entries(rating.categoryScores).map(([name, value]) => <Meter key={name} label={name} value={value} />)}</div>
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="What to improve">{rating.improvements.length ? <ul className="list-disc space-y-2 pl-5 text-sm">{rating.improvements.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nothing stands out.</p>}</Panel>
        <Panel title="What works"><ul className="list-disc space-y-2 pl-5 text-sm">{rating.strengths.map((item) => <li key={item}>{item}</li>)}</ul>
          {profile.languages.length > 0 && <div className="mt-4 space-y-2 border-t pt-4 text-sm"><p className="text-muted-foreground">Main language of each repository</p>{profile.languages.slice(0, 6).map((item) => <p key={item.name} className="flex justify-between"><span>{item.name}</span><span className="tabular-nums text-muted-foreground">{item.repos} ({item.percent}%)</span></p>)}</div>}
        </Panel>
      </div>
      <Panel title="Repositories" description="Sorted by stars. Forks and archived repositories are left out.">
        <ul className="divide-y">{profile.repos.slice(0, 20).map((repo) => (
          <li key={repo.name} className="py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><a href={repo.url} {...EXTERNAL} className="inline-flex items-center gap-1 font-medium hover:underline">{repo.name} <ExternalLink className="size-3" aria-hidden /></a><span className="text-sm text-muted-foreground">{[repo.language, `${repo.stars} stars`, `pushed ${timeAgo(repo.pushedAt)}`].filter(Boolean).join(" · ")}</span></div>
            <p className="text-sm text-muted-foreground">{repo.description || "No description"}</p>
            {repo.checks && <p className="mt-2 flex flex-wrap gap-2">{repo.checks.readme !== null && <Tag tone={repo.checks.readme ? "good" : "bad"}>{repo.checks.readme ? "README" : "No README"}</Tag>}<Tag tone={repo.checks.ci ? "good" : "plain"}>{repo.checks.ci ? "GitHub Actions" : "No CI"}</Tag><Tag tone={repo.checks.license ? "good" : "plain"}>{repo.checks.license ?? "No license"}</Tag></p>}
          </li>
        ))}</ul>
      </Panel>
    </>
  );
}
