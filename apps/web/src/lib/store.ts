"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { Activity, AiPreferences, Application, Chat, ChatMessage, GithubReport, Interview, LinkedinReport, Profile, SavedResume, Status } from "./types";
import { STATUSES } from "./types";
import { newId } from "./utils";

export type Theme = "dark" | "light" | "system";

interface Data {
  profile: Profile;
  resume: SavedResume | null;
  github: GithubReport | null;
  linkedin: LinkedinReport | null;
  interviews: Interview[];
  applications: Application[];
  /** Ids deleted here while signed in, until the server knows. */
  deletedApplications: string[];
  chats: Chat[];
  prep: Record<string, string[]>;
  solved: Record<string, { language: string; at: string }>;
  code: Record<string, string>;
  activity: Activity[];
  ai: AiPreferences;
  theme: Theme;
  analytics: boolean;
}

interface Actions {
  setProfile: (values: Partial<Profile>) => void;
  setResume: (resume: SavedResume | null) => void;
  setGithub: (report: GithubReport) => void;
  setLinkedin: (report: LinkedinReport) => void;
  addInterview: (interview: Interview) => void;
  saveApplication: (values: Partial<Application> & { company: string; role: string }) => Application;
  updateApplication: (id: string, values: Partial<Application>) => void;
  deleteApplication: (id: string) => void;
  setApplications: (applications: Application[], stillDeleted?: string[]) => void;
  saveChat: (chat: Chat) => void;
  updateMessages: (chatId: string, change: (messages: ChatMessage[]) => ChatMessage[]) => void;
  deleteChat: (id: string) => void;
  togglePrep: (company: string, step: string) => void;
  markSolved: (slug: string, language: string) => void;
  saveCode: (key: string, code: string) => void;
  setAi: (values: Partial<AiPreferences>) => void;
  setTheme: (theme: Theme) => void;
  setAnalytics: (on: boolean) => void;
  restore: (data: Partial<Data>) => void;
  reset: () => void;
}

export type Store = Data & Actions;

const EMPTY: Data = {
  profile: { name: "", targetRole: "", targetCompany: "", githubUsername: "", linkedinUrl: "" },
  resume: null,
  github: null,
  linkedin: null,
  interviews: [],
  applications: [],
  deletedApplications: [],
  chats: [],
  prep: {},
  solved: {},
  code: {},
  activity: [],
  ai: { provider: "", keys: {}, baseUrls: {}, models: {}, temperature: 0.7, maxTokens: 4096, fallback: true },
  theme: "dark",
  analytics: false,
};

const log = (activity: Activity[], title: string, detail: string, href: string): Activity[] => [{ id: newId(), title, detail, href, at: new Date().toISOString() }, ...activity].slice(0, 50);

type Json = Record<string, unknown>;
const object = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");

export function toApplication(item: Json): Application {
  const status = STATUSES.find((name) => name === item.status) ?? "Applied";
  const applied = text(item.appliedDate);
  return {
    id: text(item.id) || newId(), company: text(item.company), role: text(item.role), status, location: text(item.location), salary: text(item.salary), recruiter: text(item.recruiter),
    notes: text(item.notes), url: text(item.url), tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === "string") : [],
    appliedDate: applied.slice(0, 10), lastUpdated: text(item.lastUpdated) || applied || new Date().toISOString(),
  };
}

/** Carries over data saved by versions before 19. Scores from then were partly made up, so they are not kept. */
export function migrateState(saved: unknown, version: number): Partial<Data> {
  const old = object(saved);
  if (version >= 1) return old as Partial<Data>;
  const settings = object(old.settings);
  const provider = object(settings.aiProvider);
  const profile = object(old.profile);
  const keys: Record<string, string> = {};
  for (const [name, value] of Object.entries(object(settings.keys))) {
    const key = Array.isArray(value) ? value.find((item) => typeof item === "string" && item.trim()) : value;
    if (typeof key === "string" && key.trim()) keys[name] = key.trim();
  }
  if (text(provider.apiKey) && text(provider.provider)) keys[text(provider.provider)] ??= text(provider.apiKey);
  return {
    profile: { name: text(profile.name), targetRole: text(profile.targetRole), targetCompany: text(profile.targetCompany), githubUsername: text(profile.githubUsername), linkedinUrl: text(profile.linkedinUrl) },
    applications: list(old.jobApplications).map(toApplication).filter((item) => item.company && item.role),
    chats: list(old.copilotSessions).map((chat) => ({
      id: text(chat.id) || newId(), title: text(chat.title) || "Chat", agentId: "", pinned: Boolean(chat.pinned), updatedAt: text(chat.updatedAt) || new Date().toISOString(),
      messages: list(chat.messages).filter((item) => item.role === "user" || item.role === "assistant").map((item) => ({ id: text(item.id) || newId(), role: item.role as "user" | "assistant", content: text(item.content) })),
    })).filter((chat) => chat.messages.some((message) => message.role === "user")),
    prep: Object.fromEntries(Object.entries(object(old.companyProgress)).map(([company, steps]) => [company, Object.entries(object(steps)).filter(([, done]) => done === true).map(([id]) => id)])),
    ai: { ...EMPTY.ai, keys },
    theme: settings.theme === "light" || settings.theme === "system" ? settings.theme : "dark",
  };
}

/** Reads a backup file. Unknown and damaged parts are left out, so a bad file cannot break the app. */
export function readBackup(saved: unknown): Partial<Data> {
  const old = object(saved);
  const fits = (value: unknown, empty: unknown) => (Array.isArray(empty) ? Array.isArray(value) : empty === null ? object(value) === value : typeof value === typeof empty && Array.isArray(value) === false && value !== null);
  const data = Object.fromEntries(Object.entries(EMPTY).filter(([name, empty]) => fits(old[name], empty)).map(([name]) => [name, old[name]])) as Partial<Data>;
  if (data.applications) data.applications = list(data.applications).map(toApplication).filter((item) => item.company && item.role);
  if (data.profile) data.profile = { ...EMPTY.profile, ...Object.fromEntries(Object.entries(data.profile).filter(([name, value]) => name in EMPTY.profile && typeof value === "string")) };
  return data;
}

/** Private windows and full disks make localStorage throw. The app keeps working without saving. */
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch {
      window.dispatchEvent(new CustomEvent("career-agents:storage-full"));
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name);
    } catch {
      // Nothing was stored.
    }
  },
};

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      setProfile: (values) => set((state) => ({ profile: { ...state.profile, ...values } })),
      setResume: (resume) => set((state) => ({ resume, activity: resume ? log(state.activity, "Resume checked", `${resume.fileName}: ${resume.report.overallScore} of 100`, "/resume") : state.activity })),
      setGithub: (github) => set((state) => ({ github, activity: log(state.activity, "GitHub profile checked", `@${github.profile.username}: ${github.rating.score} of 100`, "/github") })),
      setLinkedin: (linkedin) => set((state) => ({ linkedin, activity: log(state.activity, "LinkedIn profile checked", `${linkedin.report.score} of 100`, "/linkedin") })),
      addInterview: (interview) =>
        set((state) => ({
          interviews: [interview, ...state.interviews].slice(0, 50),
          activity: log(state.activity, "Interview practised", `${interview.role || "General"}${interview.company ? ` at ${interview.company}` : ""}: ${interview.summary?.score ?? 0} of 100`, "/interview"),
        })),
      saveApplication: (values) => {
        const application: Application = {
          status: "Wishlist", location: "", salary: "", recruiter: "", notes: "", url: "", tags: [], appliedDate: new Date().toISOString().slice(0, 10), ...values, id: values.id || newId(), lastUpdated: new Date().toISOString(),
        };
        set((state) => ({ applications: [application, ...state.applications.filter((item) => item.id !== application.id)], activity: log(state.activity, "Application added", `${application.role} at ${application.company}`, "/tracker") }));
        return application;
      },
      updateApplication: (id, values) =>
        set((state) => {
          const before = state.applications.find((item) => item.id === id);
          return {
            applications: state.applications.map((item) => (item.id === id ? { ...item, ...values, lastUpdated: new Date().toISOString() } : item)),
            activity: before && values.status && values.status !== before.status ? log(state.activity, `Moved to ${values.status}`, `${before.role} at ${before.company}`, "/tracker") : state.activity,
          };
        }),
      deleteApplication: (id) => set((state) => ({ applications: state.applications.filter((item) => item.id !== id), deletedApplications: [...state.deletedApplications, id].slice(-200) })),
      setApplications: (applications, stillDeleted = []) => set({ applications, deletedApplications: stillDeleted }),
      saveChat: (chat) => set((state) => ({ chats: [chat, ...state.chats.filter((item) => item.id !== chat.id)].slice(0, 100) })),
      updateMessages: (chatId, change) => set((state) => ({ chats: state.chats.map((chat) => (chat.id === chatId ? { ...chat, messages: change(chat.messages), updatedAt: new Date().toISOString() } : chat)) })),
      deleteChat: (id) => set((state) => ({ chats: state.chats.filter((chat) => chat.id !== id) })),
      togglePrep: (company, step) =>
        set((state) => {
          const done = state.prep[company] ?? [];
          return { prep: { ...state.prep, [company]: done.includes(step) ? done.filter((item) => item !== step) : [...done, step] } };
        }),
      markSolved: (slug, language) => set((state) => (state.solved[slug] ? {} : { solved: { ...state.solved, [slug]: { language, at: new Date().toISOString() } }, activity: log(state.activity, "Problem solved", slug.replace(/-/g, " "), `/playground?problem=${slug}`) })),
      saveCode: (key, code) => set((state) => ({ code: { ...state.code, [key]: code } })),
      setAi: (values) => set((state) => ({ ai: { ...state.ai, ...values } })),
      setTheme: (theme) => set({ theme }),
      setAnalytics: (analytics) => set({ analytics }),
      restore: (data) => set({ ...EMPTY, ...data, ai: { ...EMPTY.ai, ...data.ai, keys: { ...get().ai.keys } } }),
      reset: () => set(EMPTY),
    }),
    {
      name: "career-agents-store",
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      migrate: (saved, version) => ({ ...EMPTY, ...migrateState(saved, version) }) as Store,
      merge: (saved, current) => ({ ...current, ...(saved as Partial<Data>), ai: { ...current.ai, ...(saved as Partial<Data> | undefined)?.ai } }),
      // Rendering the saved state on the server is not possible, so pages wait for it (see useReady).
      skipHydration: true,
    }
  )
);

/** Everything except API keys, for a backup file. */
export function exportData(): Partial<Data> {
  const state = useStore.getState();
  const data = Object.fromEntries((Object.keys(EMPTY) as (keyof Data)[]).map((key) => [key, state[key]])) as unknown as Data;
  return { ...data, ai: { ...data.ai, keys: {} } };
}

export const ACTIVE_STATUSES: Status[] = ["Applied", "OA", "Phone Screen", "Onsite", "Offer"];
