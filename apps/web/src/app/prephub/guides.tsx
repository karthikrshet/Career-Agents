"use client";

import { useState } from "react";
import Link from "next/link";
import { Meter, Page, Panel, Tag, inputClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

interface Company {
  id: string;
  name: string;
  interview_process: string[];
  skills: string[];
  agents: string[];
  resources: string[];
}

const steps = (company: Company) => [...company.interview_process.map((stage) => `Rehearse: ${stage}`), ...company.skills.map((skill) => `Practise: ${skill}`), "Prepare five stories with a situation, your action and a result", "Write down three questions to ask them"];

export function Guides({ companies }: { companies: Company[] }) {
  return <Page title="Company guides" description="Usual interview stages and what to practise. Companies change their process, so ask the recruiter to confirm the stages."><Content companies={companies} /></Page>;
}

function Content({ companies }: { companies: Company[] }) {
  const { prep, togglePrep, profile, setProfile } = useStore();
  const [query, setQuery] = useState("");
  const [id, setId] = useState(companies.find((item) => item.name.toLowerCase() === profile.targetCompany.toLowerCase())?.id ?? companies[0].id);
  const company = companies.find((item) => item.id === id)!;
  const done = prep[id] ?? [];
  const all = steps(company);
  const count = all.filter((step) => done.includes(step)).length;
  const shown = companies.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="grid items-start gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="space-y-3">
        <input type="search" aria-label="Search companies" placeholder="Search companies" className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} />
        <ul className="flex gap-1 overflow-x-auto md:block md:max-h-[70dvh] md:space-y-1 md:overflow-y-auto">{shown.map((item) => <li key={item.id}><button type="button" aria-current={item.id === id} onClick={() => setId(item.id)} className={cn("w-full whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-sm", item.id === id ? "bg-primary/15 font-medium text-primary" : "hover:bg-secondary")}>{item.name}</button></li>)}</ul>
      </div>
      <div className="space-y-4">
        <Panel title={company.name} actions={<><Button asChild size="sm"><Link href="/interview" onClick={() => setProfile({ targetCompany: company.name })}>Mock interview</Link></Button>{company.agents[0] && <Button asChild size="sm" variant="outline"><Link href={`/copilot?agent=${company.agents[0]}`}>Ask the coach</Link></Button>}</>}>
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">Usual stages</h3>
          <ol className="list-decimal space-y-1 pl-5">{company.interview_process.map((stage) => <li key={stage}>{stage}</li>)}</ol>
          <h3 className="mb-2 mt-5 text-sm font-medium text-muted-foreground">What they look for</h3>
          <div className="flex flex-wrap gap-2">{company.skills.map((skill) => <Tag key={skill}>{skill}</Tag>)}</div>
          {company.resources.length > 0 && <><h3 className="mb-2 mt-5 text-sm font-medium text-muted-foreground">Read</h3><ul className="list-disc space-y-1 pl-5 text-sm">{company.resources.map((item) => <li key={item}>{item}</li>)}</ul></>}
        </Panel>
        <Panel title="Your checklist">
          <Meter label={`${count} of ${all.length} done`} value={Math.round((count / all.length) * 100)} />
          <ul className="mt-4">{all.map((step) => <li key={step}><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-secondary"><input type="checkbox" className="size-4 shrink-0 accent-primary" checked={done.includes(step)} onChange={() => togglePrep(id, step)} /><span className={cn("text-sm", done.includes(step) && "text-muted-foreground line-through")}>{step}</span></label></li>)}</ul>
        </Panel>
      </div>
    </div>
  );
}
