/** `career-agents review|score|improve|ats <resume>`. */
import { analyzeResume } from './analyze.js';
import { parseResumeFile } from './file-parser.js';
import { evaluateFaangReadiness } from './faang.js';
import { c, exportsPath, fail, scoreColor, writeOutput } from '../core/output.js';

function toMarkdown(report) {
  const lines = [`# Resume report`, '', `**Overall: ${report.overallScore}/100**`, '', '| Area | Score |', '|---|---|'];
  for (const [name, score] of Object.entries(report.categoryScores)) lines.push(`| ${name} | ${score} |`);
  lines.push('', '## What to change', '', ...report.recommendations.map((item, index) => `${index + 1}. ${item}`));
  if (report.bulletRewrites.length) {
    lines.push('', '## Bullets to rewrite', '', 'Fill each [placeholder] with a real figure, or remove it.', '');
    report.bulletRewrites.forEach((item) => lines.push(`- ${item.original}`, `  - Why: ${item.reasons.join(' ')}`, `  - Try: ${item.rewrite}`));
  }
  return `${lines.join('\n')}\n`;
}

/** Analyses a resume file and saves the report as JSON and Markdown. */
export async function analyzeResumeStudio(filePath, targetCompany = '', options = {}) {
  const analysis = analyzeResume(await parseResumeFile(filePath), { targetRole: options.role, jobDescription: options.jobDescription });
  const company = targetCompany ? evaluateFaangReadiness(analysis.resume, targetCompany) : null;
  const rewrites = analysis.weakBullets.map((item) => ({ original: item.original, reasons: item.issues.map((issue) => issue.message), rewrite: item.suggestion }));
  const report = {
    overallScore: analysis.overallScore,
    categoryScores: analysis.categoryScores,
    keywordAnalysis: { matched: analysis.matchedKeywords, missing: analysis.missingKeywords, skills: analysis.skills },
    weakBullets: rewrites.map(({ original, reasons }) => ({ original, reasons })),
    bulletRewrites: rewrites,
    recommendations: analysis.recommendations.map((item) => item.message),
    companyOptimizations: company ? [{ company: company.companyName, score: company.readinessScore, missing: company.missingKeywords, tips: company.tips }] : []
  };
  report.files = {
    json: writeOutput(exportsPath('reports', 'resume-report.json'), JSON.stringify(report, null, 2)),
    markdown: writeOutput(exportsPath('reports', 'resume-report.md'), toMarkdown(report))
  };
  return report;
}

export async function runStudioCLI(action, filePath, company = '') {
  if (!filePath) return fail(`Usage: career-agents ${action} <resume.pdf|docx|md|txt|json> [company]`);
  const report = await analyzeResumeStudio(filePath, company);
  const heading = (text) => console.log(`\n${c.bold}${text}${c.reset}`);

  heading(`Resume score: ${scoreColor(report.overallScore)}${report.overallScore} / 100`);
  if (action === 'score' || action === 'ats') {
    for (const [name, score] of Object.entries(report.categoryScores)) console.log(`  ${name.padEnd(11)} ${scoreColor(score)}${score}${c.reset}`);
  }
  if (action === 'review' || action === 'ats') {
    heading('What to change');
    report.recommendations.forEach((item) => console.log(`  - ${item}`));
    if (report.recommendations.length === 0) console.log('  Nothing stands out.');
    heading('Skills for the role');
    console.log(`  Found:   ${report.keywordAnalysis.matched.join(', ') || 'none'}`);
    console.log(`  Missing: ${report.keywordAnalysis.missing.join(', ') || 'none'}`);
  }
  if (action === 'improve') {
    heading(`${report.bulletRewrites.length} bullets to improve`);
    report.bulletRewrites.slice(0, 5).forEach((item, index) => {
      console.log(`\n  ${index + 1}. ${item.original}\n     ${c.gray}${item.reasons.join(' ')}${c.reset}\n     ${c.green}Try:${c.reset} ${item.rewrite}`);
    });
  }
  for (const item of report.companyOptimizations) {
    heading(`${item.company}: ${item.score}% of the usual keywords`);
    console.log(`  Missing: ${item.missing.join(', ') || 'none'}`);
  }
  console.log(`\nFull report: ${report.files.markdown}\n`);

  const { updateLocalProfileScore } = await import('../dashboard/profile-manager.js');
  updateLocalProfileScore('resume_score', report.overallScore);
}
