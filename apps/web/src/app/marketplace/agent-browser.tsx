"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bot, Download } from "lucide-react";
import { toast } from "sonner";
import { CopyButton } from "@/components/app/copy-button";
import { Markdown } from "@/components/app/markdown";
import { Busy, Empty, Page, Tag, inputClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { download } from "@/lib/utils";
import { rankAgents } from "../../../../../packages/core/search.js";

interface Item {
  id: string;
  name: string;
  division: string;
  description: string;
  skills: string[];
}

export function AgentBrowser({ agents, divisions }: { agents: Item[]; divisions: { id: string; name: string; count: number }[] }) {
  const [query, setQuery] = useState("");
  const [division, setDivision] = useState("");
  const [open, setOpen] = useState<(Item & { prompt?: string }) | null>(null);
  const found = useMemo(() => (query.trim() ? (rankAgents(agents, query, { division, limit: 200 }) as Item[]) : agents.filter((agent) => !division || agent.division === division)), [agents, query, division]);

  const show = async (agent: Item) => {
    setOpen(agent);
    try {
      const { prompt } = await api<{ prompt: string }>(`/api/v1/agents/${agent.id}`);
      setOpen((current) => (current?.id === agent.id ? { ...current, prompt } : current));
    } catch (err) {
      toast.error((err as Error).message);
      setOpen(null);
    }
  };

  return (
    <Page wide title="All agents" description="Each agent is a detailed prompt. Chat with it here, or copy it into any AI app.">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <input type="search" aria-label="Search agents" placeholder="Search by skill, role or company" className={`${inputClass} max-w-md`} value={query} onChange={(event) => setQuery(event.target.value)} />
          <select aria-label="Division" className={`${inputClass} max-w-64`} value={division} onChange={(event) => setDivision(event.target.value)}><option value="">All divisions</option>{divisions.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.count})</option>)}</select>
          <p className="self-center text-sm text-muted-foreground" aria-live="polite">{found.length} agents</p>
        </div>
        {found.length === 0 && <Empty icon={Bot} title="No agent matches">Try another word, or all divisions.</Empty>}
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {found.map((agent) => (
            <li key={agent.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
              <div className="flex-1"><h2 className="font-semibold">{agent.name}</h2><p className="mt-1 text-sm text-muted-foreground">{agent.description}</p></div>
              <div className="flex flex-wrap gap-1.5">{agent.skills.map((skill) => <Tag key={skill}>{skill}</Tag>)}</div>
              <div className="flex gap-2"><Button asChild size="sm"><Link href={`/copilot?agent=${agent.id}`}>Chat</Link></Button><Button size="sm" variant="outline" onClick={() => void show(agent)}>See prompt</Button></div>
            </li>
          ))}
        </ul>
      </div>
      <Dialog open={open !== null} onOpenChange={(value) => !value && setOpen(null)}>
        {open && (
          <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col">
            <DialogTitle className="pr-8">{open.name}</DialogTitle>
            <DialogDescription>{open.description}</DialogDescription>
            {open.prompt ? (
              <>
                <div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href={`/copilot?agent=${open.id}`}>Chat</Link></Button><CopyButton text={open.prompt} label="Copy prompt" /><Button size="sm" variant="outline" onClick={() => download(open.prompt!, `${open.id}.md`, "text/markdown")}><Download aria-hidden /> Download</Button><CopyButton text={`npx career-agents use ${open.id} claude-code`} label="Copy install command" /></div>
                <div className="overflow-y-auto rounded-lg border bg-background p-4 text-sm"><Markdown>{open.prompt}</Markdown></div>
              </>
            ) : <Busy>Loading the prompt…</Busy>}
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}
