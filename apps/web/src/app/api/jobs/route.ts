import { z } from "zod";
import { COMPANY_BOARDS, searchJobs } from "../../../../../../packages/jobs/boards.js";
import { cached, jobsFetch } from "@/server/jobs";
import { ApiError, route } from "@/server/route";

export const maxDuration = 30;

const sources = Object.keys(COMPANY_BOARDS);
const body = z.object({
  query: z.string().trim().max(120).default(""),
  location: z.string().trim().max(100).default(""),
  remote: z.boolean().default(false),
  maxAgeDays: z.number().int().min(0).max(365).default(0),
  boards: z.array(z.object({ source: z.enum(sources as [string, ...string[]]), board: z.string().regex(/^[\w.-]{1,80}$/, "Not a board name.") })).max(5).default([]),
  resumeText: z.string().max(100_000).default(""),
});

/** Searches live job boards. The resume is only used to rank this answer. */
export const POST = route({ limit: ["jobs", 20], body }, async ({ body: { resumeText, ...search } }) => {
  if (!search.query && search.boards.length === 0) throw new ApiError(400, "Enter a job title or skill.", "INVALID_INPUT");
  const run = (text: string) => searchJobs({ ...search, resumeText: text, limit: 60, fetchImpl: jobsFetch });
  const result = resumeText ? await run(resumeText) : await cached(JSON.stringify(search), () => run(""));
  if (result.sources.every((source: { ok: boolean }) => !source.ok)) throw new ApiError(502, "No job board could be reached. Try again in a minute.", "NO_SOURCE");
  return { ...result, jobs: result.jobs.map(({ relevance, ...job }: { relevance: number; description: string }) => ({ ...job, description: job.description.slice(0, 12_000) })) };
});
