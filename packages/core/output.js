/** Terminal colours and output files shared by the CLI commands. */
import fs from 'fs';
import path from 'path';
import { resolveDataPath } from './data-dir.js';

const enabled = !process.env.NO_COLOR && (process.stdout.isTTY || Boolean(process.env.FORCE_COLOR));
const code = (value) => (enabled ? `\x1b[${value}m` : '');

export const c = {
  reset: code(0), bold: code(1), red: code(31), green: code(32), yellow: code(33), blue: code(34), magenta: code(35), cyan: code(36), gray: code(90)
};

export const scoreColor = (score) => (score >= 80 ? c.green : score >= 60 ? c.yellow : c.red);

/** A safe file name part from any text. */
export function slug(value, fallback = 'file') {
  return String(value || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || fallback;
}

/** Folder for generated files: exports/ in a checkout, ~/.career-agents/exports when installed. */
export function exportsPath(...parts) {
  return resolveDataPath('exports', ...parts);
}

export function writeOutput(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
  return filePath;
}

/** Prints a message to stderr and makes the process exit with an error. */
export function fail(message) {
  console.error(`${c.red}${message}${c.reset}`);
  process.exitCode = 1;
}

/** Splits "--name value", "--name=value" and "--flag" from the other arguments. */
export function parseArgs(args, { flags = [] } = {}) {
  const options = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--') || arg === '--') {
      positional.push(arg);
      continue;
    }
    const [name, ...rest] = arg.slice(2).split('=');
    if (rest.length > 0) options[name] = rest.join('=');
    else if (flags.includes(name)) options[name] = true;
    else if (i + 1 < args.length) options[name] = args[++i];
    else options[name] = '';
  }
  return { options, positional };
}
