import { z } from "zod";
import { hasDatabase } from "@/server/config";
import { db } from "@/server/db";
import { route } from "@/server/route";

const EVENTS = ["page_view", "resume_analyzed", "github_analyzed", "linkedin_analyzed", "interview_completed", "job_search", "agent_chat", "problem_solved"] as const;
const body = z.object({ event: z.enum(EVENTS), session: z.uuid(), path: z.string().max(200).regex(/^\/[\w/-]*$/).optional() });

/** Counts feature use when the person has turned it on. Stores no address, account or content. */
export const POST = route({ limit: ["analytics", 60], maxBytes: 2048, body }, async ({ body: { event, session, path } }) => {
  if (hasDatabase()) await db().analyticsEvent.create({ data: { eventName: event, sessionId: session, properties: path ? { path } : undefined } });
  return { ok: true };
});
