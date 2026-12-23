export interface Agent {
  id: string;
  name: string;
  division: string;
  description: string;
  filename: string;
  skills?: string[];
  companies?: string[];
  related_agents?: string[];
  tags?: string[];
}
export interface AgentWithPrompt extends Agent {
  prompt: string;
}
export interface Resume {
  header: { name: string; email: string; phone: string; linkedin: string; github: string; website: string; location: string };
  summary: string;
  experience: { role: string; company: string; location: string; duration: string; bullets: string[] }[];
  projects: { name: string; tech_stack: string; bullets: string[] }[];
  skills: string[];
  education: { degree: string; institution: string; location: string; duration: string; gpa: string }[];
  certifications: string[];
  achievements: string[];
}
export interface JobMatch {
  /** null when the posting names no skill that can be recognised. */
  score: number | null;
  matched: string[];
  missing: string[];
  missingRequired: string[];
  minYears: number | null;
}
export interface Job {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string;
  url: string;
  remote?: boolean;
  postedAt: string | null;
  salary: string | null;
  tags: string[];
  description: string;
}
export type Tool = "claude-code" | "cursor" | "copilot" | "gemini-cli" | "windsurf" | "codex" | "opencode" | "qwen" | "aider";
interface NetworkOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export const version: string;
export function listAgents(): Agent[];
export function getAgent(id: string): AgentWithPrompt | null;
export function searchAgents(query: string, options?: { division?: string; limit?: number }): Agent[];
export function listDivisions(): { division: string; name: string; description: string }[];
export function listWorkflows(): Record<string, unknown>[];
export function listCareerPaths(): Record<string, unknown>[];
export function listCompanies(): Record<string, unknown>[];
export function listTemplates(): Record<string, unknown>[];

export const TOOLS: Record<Tool, { label: string }>;
export function buildToolFile(agent: Agent, prompt: string, tool: Tool): { file: string; content: string; next: string };
export function installAgent(agent: Agent, prompt: string, tool: Tool, options?: { directory?: string; force?: boolean }): { file: string; path: string; next: string };

export function detectSkills(text: string): { name: string; category: string; count: number; index: number }[];
export function parseJobDescription(text: string): { required: string[]; preferred: string[]; skills: string[]; minYears: number | null; qualifications: string[]; wordCount: number };
export function emptyResume(): Resume;
export function normalizeResume(data: unknown): Resume;
export function parseResumeText(text: string): Resume;
export function resumeToText(resume: Resume): string;
export function parseResumeFile(path: string): Promise<Resume>;
export function analyzeResume(text: string | Resume, options?: { targetRole?: string; jobDescription?: string }): Record<string, unknown> & { overallScore: number };
export function matchResumeToJob(resume: string | Resume, job: string): JobMatch;
export function reviewBullet(text: string): { original: string; needsWork: boolean; issues: { type: string; message: string }[]; suggestion: string };
export function analyzeLinkedinText(text: string, options?: { targetRole?: string }): Record<string, unknown> & { score: number };

export function fetchGithubProfile(username: string, options?: NetworkOptions & { token?: string }): Promise<Record<string, unknown>>;
export function scoreGithubProfile(profile: Record<string, unknown>): Record<string, unknown> & { score: number };
export function listJobs(source: string, boardOrQuery?: string, options?: NetworkOptions): Promise<Job[]>;
export function searchJobs(options: NetworkOptions & { query?: string; location?: string; remote?: boolean; boards?: { source: string; board: string }[]; resumeText?: string; maxAgeDays?: number; limit?: number }): Promise<{ jobs: (Job & { match: JobMatch | null })[]; sources: { source: string; ok: boolean; count: number; error?: string }[] }>;
export function checkPosting(url: string, options?: NetworkOptions): Promise<Record<string, unknown>>;

/** @deprecated Use the functions above. */
export class CareerAgentsSDK {
  listAgents(): Promise<Agent[]>;
  getAgent(id: string): Promise<AgentWithPrompt>;
  search(query: string): Promise<Agent[]>;
}
