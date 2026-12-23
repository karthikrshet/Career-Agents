/** Reads a LinkedIn profile from a file, for the CLI and the MCP server. */
import { analyzeLinkedinText } from './analyze.js';

export * from './analyze.js';

export async function analyzeLinkedinProfile(filePath, options) {
  const { readFile } = await import('fs/promises');
  if (!filePath) throw new Error('No LinkedIn text file given.');
  let text;
  try {
    text = await readFile(filePath, 'utf8');
  } catch {
    throw new Error(`File not found: ${filePath}`);
  }
  if (!text.trim()) throw new Error('The file is empty.');
  return analyzeLinkedinText(text, options);
}

export async function runLinkedinCLI(filePath, options = {}) {
  const { c, fail, scoreColor } = await import('../core/output.js');
  if (!filePath) return fail('Usage: career-agents linkedin <profile-text-file> [--role <role>]\nCopy the text of your LinkedIn page into a .txt file first.');
  const report = await analyzeLinkedinProfile(filePath, { targetRole: options.role });
  console.log(`\n${c.bold}LinkedIn profile: ${scoreColor(report.score)}${report.score} / 100${c.reset}\n`);
  for (const [name, score] of Object.entries(report.categoryScores)) console.log(`  ${name.padEnd(11)} ${score}`);
  console.log(`\n${c.bold}What to change${c.reset}`);
  report.suggestions.forEach((item) => console.log(`  - ${item}`));
  console.log(`\n${c.bold}Headline drafts${c.reset} (fill the [placeholders])`);
  report.headlineRewrites.forEach((item) => console.log(`  - ${item}`));
  console.log(`\nSkills found: ${report.matchedKeywords.join(', ') || 'none'}\n`);
  const { updateLocalProfileScore } = await import('../dashboard/profile-manager.js');
  updateLocalProfileScore('linkedin_score', report.score);
}
