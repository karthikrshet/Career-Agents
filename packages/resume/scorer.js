/** `career-agents resume score`. */
import path from 'path';
import { analyzeResume } from './analyze.js';
import { parseResumeFile } from './file-parser.js';
import { c, fail, scoreColor } from '../core/output.js';

const quarter = (score) => Math.round(score / 4);

export function scoreResumeData(data, options) {
  if (!data) return null;
  const report = analyzeResume(data, options);
  const { categoryScores: scores } = report;
  return {
    overallScore: report.overallScore,
    subscores: {
      formatting: quarter((scores.contact + scores.structure + scores.length) / 3),
      keywords: quarter(scores.keywords),
      experience: quarter(scores.writing),
      impact: quarter(scores.impact)
    },
    categoryScores: scores,
    recommendations: report.recommendations.map((item) => item.message)
  };
}

export async function runScorerCLI(file, options = {}) {
  if (!file) return fail('Usage: career-agents resume score <file> [--role <role>]');
  const result = scoreResumeData(await parseResumeFile(file), { targetRole: options.role });
  console.log(`\n${c.bold}ATS RESUME COMPLIANCE AUDIT${c.reset}`);
  console.log(`File: ${path.basename(file)}\n`);
  console.log(`  OVERALL ATS SCORE: ${scoreColor(result.overallScore)}${result.overallScore} / 100${c.reset}\n`);
  console.log(`  Formatting & Completeness  ${result.subscores.formatting} / 25`);
  console.log(`  Keywords & Skills          ${result.subscores.keywords} / 25`);
  console.log(`  Bullet Writing             ${result.subscores.experience} / 25`);
  console.log(`  Measurable Results         ${result.subscores.impact} / 25\n`);
  if (result.recommendations.length) console.log(`${c.bold}What to change${c.reset}`);
  result.recommendations.forEach((item) => console.log(`  - ${item}`));
  console.log(`\n${c.gray}The score follows this tool's own checks. Employers' systems differ.${c.reset}\n`);
}
