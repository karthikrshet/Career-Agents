/** Reads resume files for the CLI and the MCP server. */
import fs from 'fs';
import path from 'path';
import { resolveDataPath } from '../core/data-dir.js';
import { normalizeResume, parseResumeText, resumeToText } from './parse.js';

export const RESUME_EXTENSIONS = ['.json', '.txt', '.md', '.markdown', '.pdf', '.docx'];
const MAX_BYTES = 10 * 1024 * 1024;

async function pdfText(buffer) {
  // The package's index file runs a self-test when it is imported directly.
  const { default: pdfParse } = await import('pdf-parse/lib/pdf-parse.js');
  const { text } = await pdfParse(buffer);
  if (!text.trim()) throw new Error('This PDF has no selectable text. It is probably a scan: export the resume as text or DOCX.');
  return text;
}

async function docxText(buffer) {
  const { default: mammoth } = await import('mammoth');
  const { value: html } = await mammoth.convertToHtml({ buffer });
  // Keep list items as bullets and headings as headings.
  return html
    .replace(/<li[^>]*>/g, '\n- ').replace(/<h[1-6][^>]*>/g, '\n\n## ').replace(/<\/(p|h[1-6]|ul|ol|tr)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

/** Extracts text from a resume. `name` only matters for its extension. */
export async function readResumeText(buffer, name) {
  const extension = path.extname(name).toLowerCase();
  if (buffer.length > MAX_BYTES) throw new Error('The file is larger than 10 MB.');
  if (extension === '.pdf') return pdfText(buffer);
  if (extension === '.docx') return docxText(buffer);
  if (['.txt', '.md', '.markdown', '.json'].includes(extension)) return buffer.toString('utf8').replace(/^\uFEFF/, '');
  throw new Error(`Unsupported file type "${extension || name}". Use ${RESUME_EXTENSIONS.join(', ')}.`);
}

async function download(url) {
  if (url.protocol !== 'https:') throw new Error('Only https links can be read.');
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`The link answered with status ${response.status}.`);
  const type = response.headers.get('content-type') || '';
  const fromType = /pdf/.test(type) ? '.pdf' : /wordprocessingml/.test(type) ? '.docx' : /json/.test(type) ? '.json' : /markdown/.test(type) ? '.md' : /text\/plain/.test(type) ? '.txt' : '';
  const extension = path.extname(url.pathname).toLowerCase();
  return { buffer: Buffer.from(await response.arrayBuffer()), name: `resume${RESUME_EXTENSIONS.includes(extension) ? extension : fromType}` };
}

/** @returns {Promise<object>} A structured resume from a file path or an https link. */
export async function parseResumeFile(source) {
  if (!source) throw new Error('No resume file given.');
  let buffer;
  let name = source;
  if (/^https?:\/\//i.test(source)) {
    ({ buffer, name } = await download(new URL(source)));
  } else {
    const file = path.resolve(source);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`File not found: ${source}`);
    buffer = fs.readFileSync(file);
  }
  const text = await readResumeText(buffer, name);
  if (path.extname(name).toLowerCase() === '.json') {
    try {
      return normalizeResume(JSON.parse(text));
    } catch (err) {
      throw new Error(`The resume JSON is not valid: ${err.message}`);
    }
  }
  return parseResumeText(text);
}

const savedResumePath = () => resolveDataPath('resume.json');

/** Reads the given file, or the saved resume. Returns null when there is neither. */
export async function loadResume(source) {
  if (source) return parseResumeFile(source);
  return fs.existsSync(savedResumePath()) ? normalizeResume(JSON.parse(fs.readFileSync(savedResumePath(), 'utf8'))) : null;
}

/** Stores a resume on this computer so other commands can use it. */
export function saveResume(resume) {
  const file = savedResumePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(normalizeResume(resume), null, 2)}\n`, { mode: 0o600 });
  return file;
}

export { resumeToText };
