import { z } from "zod";
import { analyzeLinkedinText } from "../../../../../../../packages/linkedin/analyze.js";
import { aiAvailable, aiSettings, completeJson, DATA_RULE, untrusted } from "@/server/ai";
import { route } from "@/server/route";

const body = z.object({ text: z.string().trim().min(20, "Paste your LinkedIn profile text.").max(30_000), targetRole: z.string().max(120).default(""), ai: z.boolean().default(false), settings: aiSettings });
const rewrite = z.object({ headlines: z.array(z.string().max(300)).min(1).max(5), about: z.string().max(3000), skills: z.array(z.string().max(60)).max(20) });

export const POST = route({ limit: ["linkedin", 20], body }, async ({ request, body: { text, targetRole, ai, settings } }) => {
  const report = analyzeLinkedinText(text, { targetRole });
  if (!ai || !aiAvailable(settings)) return { report, rewrite: null, ai: null };
  const { data, meta } = await completeJson(
    request,
    [
      { role: "system", content: `You rewrite LinkedIn profiles. ${DATA_RULE}\nReply with only JSON: {"headlines": [3 headlines of at most 220 characters], "about": "An About section of 120 to 220 words in the first person", "skills": [up to 10 skills the profile shows]}` },
      { role: "user", content: `Target role: ${targetRole || "not given"}\n\n${untrusted("profile", text)}` },
    ],
    rewrite,
    settings
  );
  return { report, rewrite: data, ai: meta };
});
