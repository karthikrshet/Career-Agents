import { z } from "zod";
import { analyzeResume } from "../../../../../../../packages/resume/analyze.js";
import { aiSettings, completeJson, DATA_RULE, untrusted } from "@/server/ai";
import { route } from "@/server/route";
import { resumeSchema } from "@/server/schemas";

export const maxDuration = 120;

const body = z.object({ text: z.string().min(30).max(100_000), targetRole: z.string().max(120).default(""), jobDescription: z.string().max(50_000).default(""), settings: aiSettings });
const answer = z.object({ resume: resumeSchema, changes: z.array(z.string().max(400)).max(12) });

const numbers = (text: string) => new Set((text.match(/\d[\d,.]*/g) ?? []).map((value) => value.replace(/[,.]+$/, "").replace(/,/g, "")));

/** Rewrites a resume with AI, then points out every number that was not in the original. */
export const POST = route({ limit: ["resume-ai", 10], body }, async ({ request, body: { text, targetRole, jobDescription, settings } }) => {
  const { data, meta } = await completeJson(
    request,
    [
      {
        role: "system",
        content: `You improve resumes. ${DATA_RULE}\nKeep every employer, title, date and degree exactly as written. Start each bullet with an action verb and say what changed because of the work. Put the most relevant items first. If a bullet has no result, end it with a placeholder such as [result: how much faster or how many users].\nReply with only JSON: {"resume": {"header": {"name","email","phone","linkedin","github","website","location"}, "summary": "", "experience": [{"role","company","location","duration","bullets": []}], "projects": [{"name","tech_stack","bullets": []}], "skills": [], "education": [{"degree","institution","location","duration","gpa"}], "certifications": [], "achievements": []}, "changes": ["what you changed and why"]}`,
      },
      { role: "user", content: `Target role: ${targetRole || "not given"}\n\n${untrusted("resume", text, 60_000)}${jobDescription ? `\n\n${untrusted("job", jobDescription, 15_000)}` : ""}` },
    ],
    answer,
    settings,
    { maxTokens: 8000 }
  );
  const known = numbers(text);
  const written = JSON.stringify(data.resume);
  return { ...data, newNumbers: [...numbers(written)].filter((value) => !known.has(value)), before: analyzeResume(text, { targetRole, jobDescription }).overallScore, after: analyzeResume(data.resume, { targetRole, jobDescription }).overallScore, ai: meta };
});
