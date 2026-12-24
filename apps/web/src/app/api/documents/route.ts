import { z } from "zod";
import { markdownToDocx, resumeToDocx } from "../../../../../../packages/documents/docx.js";
import { markdownToPdf, resumeToPdf } from "../../../../../../packages/documents/pdf.js";
import { CVBuilder } from "../../../../../../packages/pipeline/cv-builder.js";
import { generateResumeMarkdown, generateResumeText } from "../../../../../../packages/resume/generator.js";
import { route } from "@/server/route";
import { resumeSchema } from "@/server/schemas";

export const maxDuration = 30;

const FORMATS = ["pdf", "docx", "md", "txt", "html", "tex"] as const;
const TYPES: Record<(typeof FORMATS)[number], string> = {
  pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", md: "text/markdown; charset=utf-8", txt: "text/plain; charset=utf-8", html: "text/html; charset=utf-8", tex: "application/x-tex; charset=utf-8",
};
const body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("resume"), format: z.enum(FORMATS), resume: resumeSchema }),
  z.object({ kind: z.literal("markdown"), format: z.enum(["pdf", "docx", "md"]), title: z.string().max(200).default(""), content: z.string().min(1, "The document is empty.").max(200_000) }),
]);

type Input = z.output<typeof body>;

async function build(input: Input): Promise<{ content: BodyInit; warning?: string }> {
  const bytes = (data: Uint8Array) => new Uint8Array(data) as BodyInit;
  const pdf = ({ bytes: data, unsupported }: { bytes: Uint8Array; unsupported: string[] }) => ({ content: bytes(data), warning: unsupported.length ? unsupported.slice(0, 10).join(" ") : undefined });
  if (input.kind === "markdown") {
    if (input.format === "pdf") return pdf(await markdownToPdf(await import("pdf-lib"), input.content, { title: input.title }));
    if (input.format === "docx") return { content: bytes(await markdownToDocx(await import("docx"), input.content, { title: input.title })) };
    return { content: input.content };
  }
  switch (input.format) {
    case "pdf": return pdf(await resumeToPdf(await import("pdf-lib"), input.resume));
    case "docx": return { content: bytes(await resumeToDocx(await import("docx"), input.resume)) };
    case "md": return { content: generateResumeMarkdown(input.resume) };
    case "txt": return { content: generateResumeText(input.resume) };
    case "html": return { content: CVBuilder.generateHTML(input.resume) };
    case "tex": return { content: CVBuilder.generateLaTeX(input.resume) };
  }
}

/** Builds a file from a resume or from Markdown. Nothing is stored. */
export const POST = route({ limit: ["documents", 30], body }, async ({ body: input }) => {
  const { content, warning } = await build(input);
  return new Response(content, {
    headers: {
      "Content-Type": TYPES[input.format],
      "Content-Disposition": `attachment; filename="document.${input.format}"`,
      // Characters the PDF font does not have. The page offers DOCX instead.
      ...(warning ? { "X-Unsupported-Characters": encodeURIComponent(warning) } : {}),
    },
  });
});
