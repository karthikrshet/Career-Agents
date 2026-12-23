// packages/security/escape.ts
// Escaping for text placed into generated documents. React escapes its own output, so
// API responses that the UI renders must not be passed through these.

const HTML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHTML(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);
}

/** Escapes characters that would start Markdown or raw HTML, leaving ordinary punctuation readable. */
export function escapeMarkdown(value: unknown): string {
  return String(value ?? "")
    .replace(/[\\`*_[\]<>|]/g, "\\$&")
    .replace(/^(\s*)([#+-]|\d+\.)(?=\s)/gm, "$1\\$2");
}

const LATEX_REPLACEMENTS: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  $: "\\$",
  "&": "\\&",
  "%": "\\%",
  "#": "\\#",
  _: "\\_",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
};

export function escapeLatex(value: unknown): string {
  return String(value ?? "").replace(/[\\{}$&%#_~^]/g, (char) => LATEX_REPLACEMENTS[char]);
}

/** One CSV cell (RFC 4180). Cells a spreadsheet would run as a formula are prefixed with a quote. */
export function escapeCSV(value: unknown): string {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) && !/^[+-]?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Normalizes a short piece of user text: no control or invisible characters, no shell or path characters. */
export function normalizeAndSanitize(input: unknown, maxLength = 200): string {
  if (typeof input !== "string") return "";
  return input
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/[$'"\\;`|*?~<>^()[\]{}]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
