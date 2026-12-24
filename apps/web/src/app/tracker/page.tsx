"use client";

import { useMemo, useState } from "react";
import { Download, ExternalLink, Kanban, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Empty, ErrorNote, Field, Page, Tag, inputClass, textareaClass } from "@/components/app/page";
import { TailorPanel } from "@/components/jobs/tailor-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAccount } from "@/hooks/use-account";
import { api } from "@/lib/api";
import { EXTERNAL } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { STATUSES, type Application, type Status } from "@/lib/types";
import { download, formatDate, today } from "@/lib/utils";

const CLOSED: Status[] = ["Rejected", "Withdrawn"];
const blank = (): Partial<Application> => ({ company: "", role: "", status: "Applied", url: "", location: "", salary: "", recruiter: "", notes: "", appliedDate: today() });
const days = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);

/** Spreadsheets run cells that start with these characters as formulas. */
const cell = (value: string) => `"${(/^[=+\-@\t]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

export default function TrackerPage() {
  const applications = useStore((state) => state.applications);
  const [editing, setEditing] = useState<Partial<Application> | null>(null);
  const exportCsv = () => {
    const columns = ["company", "role", "status", "appliedDate", "location", "salary", "recruiter", "url", "notes"] as const;
    download("\ufeff" + [columns.join(","), ...applications.map((item) => columns.map((name) => cell(item[name])).join(","))].join("\r\n"), "applications.csv", "text/csv");
  };
  return (
    <Page wide title="Applications" description="Move each application along, and see who to follow up with." actions={<>{applications.length > 0 && <Button variant="outline" size="sm" onClick={exportCsv}><Download aria-hidden /> CSV</Button>}<Button size="sm" onClick={() => setEditing(blank())}><Plus aria-hidden /> Add</Button></>}>
      <Board onOpen={setEditing} />
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>{editing && <Editor key={editing.id ?? "new"} item={editing} onClose={() => setEditing(null)} />}</Dialog>
    </Page>
  );
}

function Board({ onOpen }: { onOpen: (item: Partial<Application>) => void }) {
  const { applications, updateApplication } = useStore();
  const { user, syncError, config } = useAccount();
  const [query, setQuery] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const shown = useMemo(() => applications.filter((item) => `${item.company} ${item.role} ${item.notes}`.toLowerCase().includes(query.trim().toLowerCase())), [applications, query]);
  const columns = STATUSES.filter((status) => showClosed || !CLOSED.includes(status));

  if (applications.length === 0) return <Empty icon={Kanban} title="No applications yet" action={<Button onClick={() => onOpen(blank())}><Plus aria-hidden /> Add your first</Button>}>Save jobs from Find jobs, from the browser extension, or add them here.</Empty>;
  return (
    <div className="space-y-4">
      <ErrorNote>{syncError && `Your account is not up to date: ${syncError}`}</ErrorNote>
      <div className="flex flex-wrap items-center gap-4">
        <input type="search" aria-label="Search applications" placeholder="Search" className={`${inputClass} max-w-xs`} value={query} onChange={(event) => setQuery(event.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} /> Show rejected and withdrawn</label>
        <p className="text-sm text-muted-foreground sm:ml-auto">{user ? "Saved in this browser and in your account" : config.accounts ? "Saved in this browser. Sign in to keep them in your account" : "Saved in this browser"}</p>
      </div>
      <div className="grid gap-4 lg:grid-flow-col lg:auto-cols-[minmax(15rem,1fr)] lg:overflow-x-auto lg:pb-2">
        {columns.map((status) => {
          const items = shown.filter((item) => item.status === status);
          return (
            <section key={status} aria-label={status} className="rounded-xl border bg-muted/40 p-2" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); if (id) updateApplication(id, { status }); }}>
              <h2 className="flex justify-between px-2 py-1.5 text-sm font-medium">{status} <span className="tabular-nums text-muted-foreground">{items.length}</span></h2>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)} className="rounded-lg border bg-card p-3">
                    <button type="button" className="block w-full text-left" onClick={() => onOpen(item)}><span className="block font-medium">{item.role}</span><span className="block text-sm text-muted-foreground">{item.company}{item.location && `, ${item.location}`}</span></button>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <select aria-label={`Status of ${item.role} at ${item.company}`} className="h-9 rounded-md border bg-input px-2 text-xs" value={item.status} onChange={(event) => updateApplication(item.id, { status: event.target.value as Status })}>{STATUSES.map((name) => <option key={name}>{name}</option>)}</select>
                      {["Applied", "OA", "Phone Screen"].includes(item.status) && days(item.lastUpdated) >= 7 ? <Tag tone="warn">Quiet for {days(item.lastUpdated)} days</Tag> : <span className="text-xs text-muted-foreground">{formatDate(item.appliedDate)}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Editor({ item, onClose }: { item: Partial<Application>; onClose: () => void }) {
  const { saveApplication, updateApplication, deleteApplication } = useStore();
  const [values, setValues] = useState(item);
  const [posting, setPosting] = useState<{ status: string; reason: string } | null>(null);
  const set = (name: keyof Application) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [name]: event.target.value }));
  const link = /^https?:\/\//.test(values.url ?? "") ? values.url! : "";

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const fields = { ...values, company: values.company!.trim(), role: values.role!.trim(), url: values.url?.trim() ?? "" };
    if (item.id) updateApplication(item.id, fields);
    else saveApplication(fields);
    onClose();
  };
  const input = (name: keyof Application, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Field label={label}><input className={inputClass} value={(values[name] as string) ?? ""} onChange={set(name)} {...props} /></Field>;

  return (
    <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
      <DialogTitle>{item.id ? `${item.role} at ${item.company}` : "Add an application"}</DialogTitle>
      <DialogDescription className="sr-only">Details of the application</DialogDescription>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {input("company", "Company", { required: true, maxLength: 200 })}
          {input("role", "Job title", { required: true, maxLength: 200 })}
          <Field label="Status"><select className={inputClass} value={values.status} onChange={set("status")}>{STATUSES.map((name) => <option key={name}>{name}</option>)}</select></Field>
          {input("appliedDate", "Date applied", { type: "date" })}
          {input("location", "Place", { maxLength: 200 })}
          {input("salary", "Pay", { maxLength: 100 })}
          {input("recruiter", "Contact", { maxLength: 200 })}
          {input("url", "Link to the posting", { type: "url", maxLength: 2000 })}
        </div>
        <Field label="Notes"><textarea className={textareaClass} rows={4} maxLength={10_000} value={values.notes ?? ""} onChange={set("notes")} /></Field>
        {link && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button asChild type="button" size="sm" variant="outline"><a href={link} {...EXTERNAL}><ExternalLink aria-hidden /> Open posting</a></Button>
            <Button type="button" size="sm" variant="outline" onClick={() => void api<{ status: string; reason: string }>("/api/jobs/check", { body: { url: link } }).then(setPosting).catch((err) => toast.error(err.message))}>Still open?</Button>
            {posting && <span><Tag tone={posting.status === "open" ? "good" : posting.status === "closed" ? "bad" : "warn"}>{posting.status}</Tag> {posting.reason}</span>}
          </div>
        )}
        {item.id && <TailorPanel company={values.company ?? ""} role={values.role ?? ""} recipient={values.recruiter} appliedDate={values.appliedDate} kinds={["cover", "outreach", "followup"]} />}
        <div className="flex justify-between gap-2 border-t pt-4">
          {item.id ? <Button type="button" variant="ghost" className="text-destructive" onClick={() => { if (window.confirm(`Delete ${item.role} at ${item.company}?`)) { deleteApplication(item.id!); onClose(); } }}><Trash2 aria-hidden /> Delete</Button> : <span />}
          <Button>Save</Button>
        </div>
      </form>
    </DialogContent>
  );
}
