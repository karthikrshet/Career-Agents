/** `career-agents resume match`: resume against one job description. */
import fs from 'fs';
import { parseJobDescription } from '../core/skills.js';
import { matchResumeToJob, normalizeResume } from './analyze.js';
import { parseResumeFile } from './file-parser.js';
import { roleFor } from './role-skills.js';
import { c, fail, scoreColor } from '../core/output.js';

const GUIDES = {
  'frontend-engineer': { workflows: ['ats-optimization'], agents: ['nextjs-performance-engineer', 'portfolio-reviewer'] },
  'backend-engineer': { workflows: ['technical-interview-week'], agents: ['backend-architect', 'database-engineer'] },
  'ai-engineer': { workflows: ['technical-interview-week'], agents: ['llm-engineer', 'rag-architect'] },
  'product-manager': { workflows: ['salary-negotiation'], agents: ['product-manager', 'product-manager-coach'] },
  default: { workflows: ['ats-optimization', 'technical-interview-week'], agents: ['ats-resume-reviewer', 'technical-interview-coach'] }
};

export function analyzeJobMatch(resumeData, jdText) {
  if (!resumeData || !jdText) return null;
  const match = matchResumeToJob(typeof resumeData === 'string' ? resumeData : normalizeResume(resumeData), jdText);
  const role = roleFor(jdText.split('\n').find((line) => line.trim()) || '');
  const guide = GUIDES[role.id] || GUIDES.default;
  const lower = (items) => items.map((item) => item.toLowerCase());
  return {
    matchPercentage: match.score,
    matchedKeywords: lower(match.matched),
    missingKeywords: lower(match.missing),
    strengths: match.matched.slice(0, 5),
    weaknesses: match.missing.slice(0, 5),
    missingRequired: match.missingRequired,
    // Share of the comparison that rests on skills the resume names directly.
    confidence: match.matched.length ? Math.round((match.skills.filter((item) => item.evidence === 'stated').length / match.matched.length) * 100) : 0,
    minYears: parseJobDescription(jdText).minYears,
    suggestions: match.missing.length
      ? [`Not on your resume: ${match.missing.slice(0, 5).join(', ')}. Add the ones you have used, with where and how.`]
      : match.skills.length ? ['Your resume shows every skill the posting names. Work on the results in your bullets next.'] : ['The posting names no skill this tool recognises.'],
    recommendations: { paths: [role.id], workflows: guide.workflows, agents: guide.agents }
  };
}

export async function runJobMatchCLI(resumePath, jdPathOrText) {
  if (!resumePath || !jdPathOrText) return fail('Usage: career-agents resume match <resume-file> <job-description-file-or-text>');
  const text = jdPathOrText.length < 1024 && fs.existsSync(jdPathOrText) ? fs.readFileSync(jdPathOrText, 'utf8') : jdPathOrText;
  const result = analyzeJobMatch(await parseResumeFile(resumePath), text);
  if (!result) return fail('The job description is empty.');
  console.log(`\n${c.bold}Job match: ${result.matchPercentage === null ? 'not scored' : `${scoreColor(result.matchPercentage)}${result.matchPercentage}%`}${c.reset}\n`);
  console.log(`  On your resume: ${result.matchedKeywords.join(', ') || 'none'}`);
  console.log(`  Missing:        ${result.missingKeywords.join(', ') || 'none'}`);
  if (result.minYears) console.log(`  Experience asked for: ${result.minYears}+ years`);
  console.log();
  result.suggestions.forEach((item) => console.log(`  ${item}`));
  console.log(`\n  Agents to try: ${result.recommendations.agents.join(', ')}\n`);
}
