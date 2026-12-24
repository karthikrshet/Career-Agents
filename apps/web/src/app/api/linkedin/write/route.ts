import { z } from "zod";
import { aiSettings, complete, DATA_RULE, untrusted } from "@/server/ai";
import { route } from "@/server/route";

export const maxDuration = 60;

const KINDS = {
  post: "a LinkedIn post of 80 to 180 words. The first line must make sense alone. Short paragraphs, no more than two hashtags",
  comment: "a LinkedIn comment of at most 60 words that adds something to the post",
  recruiter: "a reply to a recruiter of at most 100 words that asks the questions needed to judge the role",
  referral: "a message of at most 90 words that asks someone for a referral and makes it easy to say no",
  thanks: "a thank-you note of at most 80 words after an interview",
} as const;

const body = z.object({ kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]]), notes: z.string().trim().min(10, "Write a few notes first.").max(8000), tone: z.enum(["plain", "warm", "direct"]).default("plain"), settings: aiSettings });

export const POST = route({ limit: ["linkedin-ai", 15], body }, async ({ request, body: { kind, notes, tone, settings } }) => {
  const { text, meta } = await complete(request, [{ role: "system", content: `Write ${KINDS[kind]}. Tone: ${tone}. Write like a person: no hype, no "excited to announce", no emoji unless the notes use them. ${DATA_RULE} Reply with only the text.` }, { role: "user", content: untrusted("notes", notes) }], settings, { maxTokens: 1200 });
  return { text: text.trim(), ai: meta };
});
