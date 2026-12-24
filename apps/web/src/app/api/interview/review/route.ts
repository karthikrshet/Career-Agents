import { z } from "zod";
import { averageInterviewScore, evaluateInterviewAnswer } from "../../../../../../../packages/interview/evaluate.js";
import { aiAvailable, aiSettings, completeJson, DATA_RULE, untrusted } from "@/server/ai";
import { MODES } from "@/server/interview";
import { route } from "@/server/route";

export const maxDuration = 90;

const body = z.object({ mode: z.enum(MODES), role: z.string().max(120).default(""), level: z.string().max(40).default(""), language: z.string().max(40).default("English"), answers: z.array(z.object({ question: z.string().max(1000), answer: z.string().max(10_000) })).min(1).max(10), settings: aiSettings });
const score = z.number().min(0).max(100).transform(Math.round);
const review = z.object({ answers: z.array(z.object({ score, feedback: z.string().max(1200), better: z.string().max(1500).default("") })), strengths: z.array(z.string().max(300)).max(5), improvements: z.array(z.string().max(300)).max(5), summary: z.string().max(1000) });

/** Reviews the answers with AI. Without a provider it checks their structure only, and says so. */
export const POST = route({ limit: ["interview", 15], body }, async ({ request, body: { mode, role, level, language, answers, settings } }) => {
  if (aiAvailable(settings) && answers.some((item) => item.answer.trim())) {
    const { data, meta } = await completeJson(
      request,
      [
        { role: "system", content: `You are an experienced interviewer giving honest, useful feedback. Judge only what was said. An empty answer scores 0 and a vague one below 40. A score above 85 needs a specific, correct and complete answer. Point out technical mistakes. ${DATA_RULE}\nFor each answer give "score" (0 to 100), "feedback" (2 or 3 sentences) and "better" (how to restructure this answer, with [placeholders] for facts that were not given). Write in ${language}.\nReply with only JSON: {"answers": [{"score": 0, "feedback": "", "better": ""}], "strengths": [], "improvements": [], "summary": ""}` },
        { role: "user", content: `Type: ${mode.replace("_", " ")}\nRole: ${role || "not given"}\nLevel: ${level || "not given"}\n\n${answers.map((item, index) => `Question ${index + 1}: ${item.question}\n${untrusted("answer", item.answer || "(no answer)", 8000)}`).join("\n\n")}` },
      ],
      review.refine((value) => value.answers.length === answers.length, `answers must have ${answers.length} items`),
      settings,
      { maxTokens: 6000 }
    );
    return { answers: answers.map((item, index) => ({ ...item, ...data.answers[index] })), summary: { score: averageInterviewScore(data.answers), strengths: data.strengths, improvements: data.improvements, text: data.summary }, reviewedBy: "ai", ai: meta };
  }
  const checked = answers.map((item) => {
    const result = evaluateInterviewAnswer(item.answer);
    return { ...item, score: result.score, feedback: result.feedback.join(" "), better: "" };
  });
  return { answers: checked, summary: { score: averageInterviewScore(checked), strengths: [], improvements: [...new Set(checked.flatMap((item) => (item.score < 100 ? [item.feedback] : [])))].slice(0, 3), text: "Checked for length, your own actions, a result and a number. Add an AI key in Settings to have the content reviewed." }, reviewedBy: "rules" };
});
