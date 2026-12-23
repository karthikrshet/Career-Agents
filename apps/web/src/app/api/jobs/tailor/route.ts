import { z } from "zod";
import { CoverLetterBuilder } from "../../../../../../../packages/pipeline/cover-letter.js";
import { OutreachGenerator } from "../../../../../../../packages/pipeline/outreach.js";
import { parseResumeText } from "../../../../../../../packages/resume/parse.js";
import { aiAvailable, aiSettings, complete, DATA_RULE, untrusted } from "@/server/ai";
import { route } from "@/server/route";

export const maxDuration = 60;

const KINDS = {
  cover: "Write a cover letter of 180 to 260 words. Open with the role. Give two or three achievements from the resume that match the job. End with one specific reason for this company, or a [placeholder] if the job text gives none.",
  outreach: "Write a LinkedIn connection note to the recruiter. At most 280 characters. One fact about the candidate, one question.",
  followup: "Write a follow-up email of at most 90 words, with a subject line, for an application that has had no answer.",
} as const;

const body = z.object({
  kind: z.enum(["cover", "outreach", "followup"]), resumeText: z.string().min(30, "Add your resume first.").max(100_000), company: z.string().max(200).default(""), role: z.string().max(200).default(""),
  jobDescription: z.string().max(50_000).default(""), recipient: z.string().max(100).default(""), appliedDate: z.string().max(20).default(""), settings: aiSettings,
});

/** Drafts from the resume. Without an AI provider it fills a template with resume facts. */
export const POST = route({ limit: ["tailor", 20], body }, async ({ request, body: input }) => {
  const { kind, resumeText, company, role, jobDescription, recipient, appliedDate, settings } = input;
  if (aiAvailable(settings)) {
    const { text, meta } = await complete(
      request,
      [
        { role: "system", content: `You write job application messages in plain, natural language. ${DATA_RULE} ${KINDS[kind]} Reply with only the message.` },
        { role: "user", content: `Company: ${company || "[company]"}\nRole: ${role || "[role]"}${recipient ? `\nRecipient: ${recipient}` : ""}${appliedDate ? `\nApplied on: ${appliedDate}` : ""}\n\n${untrusted("resume", resumeText)}${jobDescription ? `\n\n${untrusted("job", jobDescription, 15_000)}` : ""}` },
      ],
      settings,
      { maxTokens: 1500 }
    );
    return { text: text.trim(), ai: meta };
  }
  const resume = parseResumeText(resumeText);
  const text =
    kind === "cover" ? CoverLetterBuilder.generateCoverLetter({ candidate: resume, companyName: company, jobTitle: role, jobDescription })
    : kind === "outreach" ? OutreachGenerator.generateLinkedInNote({ recipientName: recipient, company, role, resume })
    : OutreachGenerator.generateFollowUpEmail({ company, role, appliedDate, resume });
  return { text, ai: null };
});
