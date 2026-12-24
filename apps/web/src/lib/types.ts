export interface Profile {
  name: string;
  targetRole: string;
  targetCompany: string;
  githubUsername: string;
  linkedinUrl: string;
}

export interface ResumeData {
  header: { name: string; email: string; phone: string; linkedin: string; github: string; website: string; location?: string };
  summary: string;
  experience: { role: string; company: string; location: string; duration: string; bullets: string[] }[];
  projects: { name: string; tech_stack: string; bullets: string[] }[];
  skills: string[];
  education: { degree: string; institution: string; location?: string; duration: string; gpa: string }[];
  certifications: string[];
  achievements: string[];
}

export interface BulletReview {
  original: string;
  issues: { type: string; message: string }[];
  suggestion: string;
}

export interface JobMatch {
  score: number | null;
  matched: string[];
  missing: string[];
  missingRequired: string[];
  minYears: number | null;
  skills: { skill: string; required: boolean; matched: boolean; evidence: "stated" | "implied" | "missing"; mentionsInJob: number; mentionsInResume: number }[];
}

export interface ResumeReport {
  overallScore: number;
  categoryScores: Record<"contact" | "structure" | "keywords" | "impact" | "writing" | "length", number>;
  resume: ResumeData;
  wordCount: number;
  targetRole: { id: string; name: string };
  skills: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  jobMatch: JobMatch | null;
  bulletStats: { total: number; withNumbers: number; withVerbs: number };
  weakBullets: BulletReview[];
  recommendations: { priority: "high" | "medium" | "low"; message: string }[];
}

export interface SavedResume {
  text: string;
  fileName: string;
  targetRole: string;
  jobDescription: string;
  report: ResumeReport;
  savedAt: string;
}

export interface GithubRepo {
  name: string;
  url: string;
  description: string;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  pushedAt: string;
  checks: { readme: boolean | null; license: string | null; ci: boolean } | null;
}

export interface GithubReport {
  profile: { username: string; name: string; bio: string; avatarUrl: string; url: string; followers: number; publicRepos: number; ownRepos: number; stars: number; forks: number; activeRepos: number; languages: { name: string; repos: number; percent: number }[]; repos: GithubRepo[] };
  rating: { score: number; grade: string; categoryScores: Record<string, number>; strengths: string[]; improvements: string[] };
  analyzedAt: string;
}

export interface LinkedinReport {
  report: { score: number; categoryScores: Record<string, number>; suggestions: string[]; headlineRewrites: string[]; matchedKeywords: string[]; missingKeywords: string[] };
  rewrite: { headlines: string[]; about: string; skills: string[] } | null;
  analyzedAt: string;
}

export const STATUSES = ["Wishlist", "Applied", "OA", "Phone Screen", "Onsite", "Offer", "Rejected", "Withdrawn"] as const;
export type Status = (typeof STATUSES)[number];

export interface Application {
  id: string;
  company: string;
  role: string;
  status: Status;
  location: string;
  salary: string;
  recruiter: string;
  notes: string;
  url: string;
  tags: string[];
  appliedDate: string;
  lastUpdated: string;
}

export interface JobListing {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string;
  remote: boolean | null;
  url: string;
  postedAt: string | null;
  employmentType: string;
  salary: string | null;
  skills: string[];
  description: string;
  match: { score: number; matched: string[]; missing: string[] } | null;
}

export type InterviewMode = "behavioral" | "technical" | "system_design" | "hr";

export interface InterviewAnswer {
  question: string;
  answer: string;
  score: number;
  feedback: string;
  better: string;
}

export interface Interview {
  id: string;
  company: string;
  role: string;
  mode: InterviewMode;
  level: string;
  answers: InterviewAnswer[];
  summary: { score: number; strengths: string[]; improvements: string[]; text: string } | null;
  /** "ai" when a model reviewed the answers, "rules" when only their structure was checked. */
  reviewedBy: "ai" | "rules";
  finishedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  error?: boolean;
}

export interface Chat {
  id: string;
  title: string;
  agentId: string;
  messages: ChatMessage[];
  pinned: boolean;
  updatedAt: string;
}

export interface Activity {
  id: string;
  title: string;
  detail: string;
  href: string;
  at: string;
}

export interface AiPreferences {
  /** Empty means "let the gateway choose". */
  provider: string;
  keys: Record<string, string>;
  baseUrls: Record<string, string>;
  models: Record<string, string>;
  temperature: number;
  maxTokens: number;
  fallback: boolean;
}
