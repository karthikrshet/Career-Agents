/** Helpers for the MCP tools. */
import path from 'path';
import { normalizeResume, parseResumeText, resumeToText } from '../../packages/resume/parse.js';
import { loadResume } from '../../packages/resume/file-parser.js';
import { exportsPath } from '../../packages/core/output.js';

/** An expected problem. Its message goes to the client; anything else is reported as an internal error. */
export class ToolError extends Error {}

export const text = (description, extra = {}) => ({ type: 'string', description, maxLength: 200_000, ...extra });
export const required = (description, extra = {}) => text(description, { minLength: 1, ...extra });
export const schema = (properties, requiredNames = []) => ({ type: 'object', properties, ...(requiredNames.length ? { required: requiredNames } : {}) });

export const READ_ONLY = { readOnlyHint: true, openWorldHint: false };
export const READS_WEB = { readOnlyHint: true, openWorldHint: true };
export const WRITES_LOCAL = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
export const WRITES_WEB = { readOnlyHint: false, destructiveHint: true, openWorldHint: true };

/** Reads a resume given as text or JSON. */
export function toResume(value) {
  if (value && typeof value === 'object') return normalizeResume(value);
  const source = String(value || '').trim();
  if (source.startsWith('{')) {
    try {
      return normalizeResume(JSON.parse(source));
    } catch {
      throw new ToolError('The resume looks like JSON but cannot be parsed.');
    }
  }
  return parseResumeText(source);
}

/** The resume from the arguments, or the one saved on this computer. */
export async function resumeOrSaved(value) {
  if (value && (typeof value === 'object' || String(value).trim())) {
    const resume = toResume(value);
    const isText = typeof value === 'string' && !value.trim().startsWith('{');
    return { resume, text: isText ? value : resumeToText(resume), isText };
  }
  const saved = await loadResume();
  if (!saved) throw new ToolError('No resume given and none is saved. Pass the resume text, or store one with save_resume.');
  return { resume: saved, text: resumeToText(saved), isText: false };
}

/** Generated files stay inside the exports folder (or CAREER_AGENTS_OUTPUT_DIR). */
export function outputFile(requested, fallback, extension) {
  const base = path.resolve(process.env.CAREER_AGENTS_OUTPUT_DIR || exportsPath());
  const wanted = String(requested || fallback).trim();
  const file = path.isAbsolute(wanted) ? path.resolve(wanted) : path.resolve(base, wanted.replace(/^(?:\.[\\/])?exports[\\/]/, ''));
  if (file !== base && !file.startsWith(base + path.sep)) {
    throw new ToolError(`Files can only be written to ${base}. Set CAREER_AGENTS_OUTPUT_DIR to use another folder.`);
  }
  return path.extname(file).toLowerCase() === extension ? file : `${file}${extension}`;
}

export function parseJsonList(value, name) {
  let list = value;
  if (typeof value === 'string') {
    try {
      list = JSON.parse(value);
    } catch {
      throw new ToolError(`${name} must be a list, or a JSON string holding one.`);
    }
  }
  if (!Array.isArray(list)) throw new ToolError(`${name} must be a list.`);
  return list.slice(0, 200);
}
