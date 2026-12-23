import { z } from "zod";
import { parseJobDescription } from "../../../../../../../packages/core/skills.js";
import { aiAvailable, aiSettings, completeJson, DATA_RULE, untrusted } from "@/server/ai";
import { bankQuestions, companySkills, MODES } from "@/server/interview";
import { route } from "@/server/route";
import { safeLogger } from "../../../../../../../packages/security";

export const maxDuration = 60;

const body = z.object({
  mode: z.enum(MODES), company: z.string().max(100).default(""), role: z.string().max(120).default(""), level: z.string().max(40).default(""), count: z.number().int().min(1).max(10).default(5),
  language: z.string().max(40).default("English"), jobDescription: z.string().max(50_000).default(""), resumeText: z.string().max(100_000).default(""), settings: aiSettings,
});

export const POST = route({ limit: ["interview", 15], body }, async ({ request, body: input }) => {
  const { mode, company, role, level, count, language, jobDescription, resumeText, settings } = input;
  const skills = jobDescription ? parseJobDescription(jobDescription).required : companySkills(company);
  if (aiAvailable(settings)) {
    try {
      const { data, meta } = await completeJson(
        request,
        [
          { role: "system", content: `You are preparing a practice interview. Write ${count} different questions, from easier to harder, that can be answered in three minutes each by speaking. Do not claim that a company really asks them. ${DATA_RULE}\nWrite the questions in ${language}. Reply with only JSON: {"questions": ["..."]}` },
          { role: "user", content: `Type: ${mode.replace("_", " ")}\nRole: ${role || "not given"}\nLevel: ${level || "not given"}\nCompany: ${company || "not given"}\nSkills: ${skills.slice(0, 12).join(", ") || "not given"}${resumeText ? `\n\n${untrusted("resume", resumeText, 12_000)}` : ""}${jobDescription ? `\n\n${untrusted("job", jobDescription, 12_000)}` : ""}` },
        ],
        z.object({ questions: z.array(z.string().min(5).max(800)).min(1).max(12) }),
        settings
      );
      return { questions: data.questions.slice(0, count), source: "ai", ai: meta };
    } catch (err) {
      if (request.signal.aborted) throw err;
      safeLogger.warn("Interview questions fell back to the question bank", (err as Error).message);
      return { questions: bankQuestions(mode, skills, count), source: "bank", notice: `The AI provider did not answer, so these come from the built-in list. ${(err as Error).message}` };
    }
  }
  return { questions: bankQuestions(mode, skills, count), source: "bank" };
});
