"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { send } from "@/lib/api";
import type { ResumeData } from "@/lib/types";
import { download } from "@/lib/utils";

const RESUME_FORMATS = [["pdf", "PDF"], ["docx", "Word (DOCX)"], ["md", "Markdown"], ["txt", "Plain text"], ["html", "Web page (HTML)"], ["tex", "LaTeX"]] as const;

type Source = { kind: "resume"; resume: ResumeData } | { kind: "markdown"; title: string; content: string };

export async function downloadDocument(source: Source, format: string, name: string) {
  try {
    const response = await send("/api/documents", { body: { ...source, format } });
    download(await response.blob(), `${name}.${format}`);
    const missing = response.headers.get("X-Unsupported-Characters");
    if (missing) toast.warning(`The PDF font has no ${decodeURIComponent(missing)}. Download the Word file instead.`);
  } catch (err) {
    toast.error((err as Error).message);
  }
}

export function DownloadMenu({ source, name, label = "Download" }: { source: Source; name: string; label?: string }) {
  const formats = source.kind === "resume" ? RESUME_FORMATS : RESUME_FORMATS.slice(0, 3);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button size="sm" variant="outline"><Download aria-hidden /> {label}</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {formats.map(([format, title]) => <DropdownMenuItem key={format} onSelect={() => void downloadDocument(source, format, name)}>{title}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
