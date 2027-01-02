/** What the extension keeps, all of it in this browser only, and its calls to the website. */
import type { Details } from "./page";

export interface Settings {
  resumeText: string;
  details: Details;
  /** The Career Agents site to use. */
  site: string;
  /** Created in the site's Settings. Connects the extension to an account. */
  token: string;
  provider: string;
  apiKey: string;
}

export interface SavedJob {
  company: string;
  role: string;
  location: string;
  salary: string;
  url: string;
  status: string;
  notes: string;
  savedAt: string;
}

/** The website runs on the person's own computer. */
export const DEFAULT_SITE = "http://localhost:3000";
/** The first versions used a site that is no longer online. */
const CLOSED_SITE = "https://career-agents.vercel.app";
export const EMPTY: Settings = {
  resumeText: "",
  details: { firstName: "", lastName: "", email: "", phone: "", location: "", linkedin: "", github: "", website: "" },
  site: DEFAULT_SITE,
  token: "",
  provider: "groq",
  apiKey: "",
};

export async function loadSettings(): Promise<Settings> {
  const { settings } = (await chrome.storage.local.get("settings")) as { settings?: Partial<Settings> };
  const loaded = { ...EMPTY, ...settings, details: { ...EMPTY.details, ...settings?.details } };
  // A token of the closed site works nowhere else.
  return loaded.site === CLOSED_SITE ? { ...loaded, site: DEFAULT_SITE, token: "" } : loaded;
}
export const saveSettings = (settings: Settings) => chrome.storage.local.set({ settings });

export async function loadJobs(): Promise<SavedJob[]> {
  const { jobs } = (await chrome.storage.local.get("jobs")) as { jobs?: SavedJob[] };
  return Array.isArray(jobs) ? jobs : [];
}
export const saveJobs = (jobs: SavedJob[]) => chrome.storage.local.set({ jobs: jobs.slice(0, 500) });

/** Returns the origin when it is a place the resume and token may be sent to. */
export function siteOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("The site address is not valid.");
  }
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new Error("The site address must start with https://.");
  return url.origin;
}

export async function callSite<T>(settings: Settings, path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await fetch(`${siteOrigin(settings.site)}${path}`, {
    method,
    credentials: "omit",
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(settings.token ? { Authorization: `Bearer ${settings.token.trim()}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  }).catch((error: Error) => {
    throw new Error(error.name === "TimeoutError" ? "The site took too long to answer." : "The site could not be reached. Start Career Agents on this computer, or change the address in the extension's settings.");
  });
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (response.status === 401) throw new Error("The connection token is not valid any more. Create a new one in the site's Settings.");
  if (!response.ok || !data) throw new Error(data?.error ?? `The site answered with status ${response.status}.`);
  return data as T;
}

/** A spreadsheet reads cells that start with = + - or @ as formulas, so those get a quote in front. */
export function toCsv(jobs: SavedJob[]): string {
  const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
  const rows = jobs.map((job) => [job.company, job.role, job.status, job.location, job.salary, job.url, job.savedAt.slice(0, 10), job.notes]);
  return [["Company", "Job title", "Status", "Place", "Pay", "Link", "Saved", "Notes"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
