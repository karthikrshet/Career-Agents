import { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { htmlToText } from "../../../packages/jobs/boards.js";
import { matchResumeToJob } from "../../../packages/resume/analyze.js";
import { callSite, EMPTY, loadJobs, loadSettings, saveJobs, siteOrigin, toCsv, type SavedJob, type Settings } from "./data";
import { fillForm, readJob } from "./page";

interface Job {
  title: string;
  company: string;
  location: string;
  salary: string;
  url: string;
  description: string;
}
interface Match {
  score: number | null;
  matched: string[];
  missing: string[];
  minYears: number | null;
}

const NOT_ALLOWED = "Click the Career Agents icon in the toolbar while you are on the job posting. Chrome lets the extension read a page only after that.";

async function run<A extends unknown[], R>(func: (...args: A) => R, ...args: A): Promise<R> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new Error("There is no page open.");
  try {
    const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
    return frame.result as R;
  } catch {
    throw new Error(NOT_ALLOWED);
  }
}

function Panel() {
  const [settings, setSettings] = useState<Settings>(EMPTY);
  const [ready, setReady] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const act = useCallback(async (label: string, work: () => Promise<string | void>) => {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      setNotice((await work()) ?? "");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy("");
    }
  }, []);
  const read = useCallback(() => act("Reading the page", async () => {
    const raw = await run(readJob);
    setDraft("");
    setJob({ title: raw.title, company: raw.company, location: raw.location, salary: raw.salary, url: raw.url, description: (htmlToText(raw.descriptionHtml) as string).slice(0, 40_000) });
    if (raw.source === "page") return "This page has no job data, so check the text below. You can also select the job description and read again.";
  }), [act]);

  useEffect(() => {
    void Promise.all([loadSettings(), loadJobs()]).then(([saved, list]) => {
      setSettings(saved);
      setJobs(list);
      setReady(true);
      void read();
    });
    const onMessage = (message: { type?: string }) => { if (message.type === "page-allowed") void read(); };
    const onChange = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.settings) void loadSettings().then(setSettings);
      if (changes.jobs) void loadJobs().then(setJobs);
    };
    chrome.runtime.onMessage.addListener(onMessage);
    chrome.storage.onChanged.addListener(onChange);
    return () => {
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.storage.onChanged.removeListener(onChange);
    };
  }, [read]);

  const match = useMemo(() => (job?.description && settings.resumeText ? (matchResumeToJob(settings.resumeText, job.description) as Match) : null), [job?.description, settings.resumeText]);
  const saved = job && jobs.find((item) => item.url === job.url);

  const save = (status: string) => act("Saving", async () => {
    if (!job?.company.trim() || !job.title.trim()) throw new Error("Fill in the job title and the company first.");
    const entry: SavedJob = { company: job.company.trim().slice(0, 200), role: job.title.trim().slice(0, 200), location: job.location.slice(0, 200), salary: job.salary.slice(0, 100), url: job.url.slice(0, 2000), status, notes: saved?.notes ?? "", savedAt: new Date().toISOString() };
    const list = [entry, ...jobs.filter((item) => item.url !== entry.url)];
    await saveJobs(list);
    setJobs(list);
    if (!settings.token) return "Saved in this browser.";
    const { savedAt: _savedAt, ...fields } = entry;
    const stored = await callSite<{ id: string; status: string; existing?: boolean }>(settings, "/api/jobs/applications", fields);
    if (stored.existing && stored.status !== status) await callSite(settings, `/api/jobs/applications/${stored.id}`, { status }, "PATCH");
    return "Saved here and in your account.";
  });
  const write = (kind: "cover" | "outreach") => act("Writing", async () => {
    if (!settings.resumeText) throw new Error("Add your resume in the settings first.");
    const ai = settings.apiKey ? { settings: { providerOrder: [settings.provider], keys: { [settings.provider]: [settings.apiKey] } } } : {};
    const result = await callSite<{ text: string; ai: unknown }>(settings, "/api/jobs/tailor", { kind, resumeText: settings.resumeText, company: job?.company, role: job?.title.slice(0, 200), jobDescription: job?.description, ...ai });
    setDraft(result.text);
    return result.ai ? "Check every fact before you send it." : "Made from a template and your resume. Fill in the [placeholders].";
  });
  const fill = () => act("Filling the form", async () => {
    if (!Object.values(settings.details).some(Boolean)) throw new Error("Add your details in the settings first.");
    const { filled } = await run(fillForm, settings.details);
    return filled.length ? `Filled in: ${filled.join(", ")}. Check them, and send the form yourself.` : "No empty field that I know was found on this page.";
  });
  const change = (name: keyof Job) => (event: { target: { value: string } }) => setJob((current) => current && { ...current, [name]: event.target.value });
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`\uFEFF${toCsv(jobs)}`], { type: "text/csv" }));
    link.download = "saved-jobs.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  if (!ready) return null;
  return (
    <main>
      <header><h1>Career Agents</h1><button type="button" className="quiet" onClick={() => void chrome.runtime.openOptionsPage()}>Settings</button></header>
      {!settings.resumeText && <section className="note"><p>Add your resume once to see how well each job fits it.</p><button type="button" onClick={() => void chrome.runtime.openOptionsPage()}>Add my resume</button></section>}
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}
      <div className="row"><button type="button" disabled={Boolean(busy)} onClick={() => void read()}>Read this page</button><button type="button" disabled={Boolean(busy)} onClick={() => void fill()}>Fill in the form</button></div>
      {busy && <p aria-live="polite">{busy}…</p>}
      {job && (
        <>
          <section>
            <label>Job title<input value={job.title} onChange={change("title")} /></label>
            <label>Company<input value={job.company} onChange={change("company")} /></label>
            <label>Place<input value={job.location} onChange={change("location")} /></label>
            {job.salary && <p>Pay: {job.salary}</p>}
            <div className="row"><button type="button" className="main" disabled={Boolean(busy)} onClick={() => void save("Wishlist")}>{saved ? "Save again" : "Save job"}</button><button type="button" disabled={Boolean(busy)} onClick={() => void save("Applied")}>I applied</button></div>
            {saved && <p className="small">Saved as {saved.status}.</p>}
          </section>
          {match && (
            <section>
              {match.score === null ? <p>This text names no skill I know, so there is nothing to compare.</p> : (
                <>
                  <h2>{match.score}% of its skills are on your resume</h2>
                  {match.matched.length > 0 && <p><span className="good">You have</span> {match.matched.join(", ")}</p>}
                  {match.missing.length > 0 && <p><span className="bad">Not on your resume</span> {match.missing.join(", ")}</p>}
                  {match.minYears ? <p>It asks for {match.minYears} or more years.</p> : null}
                </>
              )}
            </section>
          )}
          <section>
            <div className="row"><button type="button" disabled={Boolean(busy)} onClick={() => void write("cover")}>Cover letter</button><button type="button" disabled={Boolean(busy)} onClick={() => void write("outreach")}>Note to recruiter</button></div>
            {draft && <><textarea aria-label="Draft" rows={12} value={draft} onChange={(event) => setDraft(event.target.value)} /><button type="button" onClick={() => void act("Copying", async () => { await navigator.clipboard.writeText(draft); return "Copied."; })}>Copy</button></>}
          </section>
          <details><summary>Job description</summary><textarea aria-label="Job description" rows={14} value={job.description} onChange={change("description")} /></details>
        </>
      )}
      {jobs.length > 0 && (
        <details>
          <summary>Saved jobs ({jobs.length})</summary>
          <ul>{jobs.map((item) => <li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.role}</a><span>{item.company}, {item.status}</span><button type="button" className="quiet" aria-label={`Remove ${item.role} at ${item.company}`} onClick={() => { const list = jobs.filter((other) => other.url !== item.url); setJobs(list); void saveJobs(list); }}>Remove</button></li>)}</ul>
          <div className="row"><button type="button" onClick={download}>Download as CSV</button>{settings.token && <a href={`${siteOrigin(settings.site)}/tracker`} target="_blank" rel="noreferrer">Open my applications</a>}</div>
        </details>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Panel />);
