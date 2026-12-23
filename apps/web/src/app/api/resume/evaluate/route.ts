import { z } from "zod";
import { analyzeResume } from "../../../../../../../packages/resume/analyze.js";
import { route } from "@/server/route";

const body = z.object({ text: z.string().trim().min(30, "The resume is empty.").max(200_000), targetRole: z.string().max(120).default(""), jobDescription: z.string().max(50_000).default("") });

/** Scores a resume with fixed rules. The same text always gives the same score. */
export const POST = route({ limit: ["resume", 30], body }, ({ body: { text, ...options } }) => analyzeResume(text, options));
