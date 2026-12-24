/** Which skills of a job description a resume mentions, and how often. */
import { matchResumeToJob } from './analyze.js';

export function generateKeywordHeatmap(resumeText = '', jobDescriptionText = '') {
  const match = matchResumeToJob(resumeText, jobDescriptionText);
  const matched = match.skills.filter((item) => item.matched);
  const missing = match.skills.filter((item) => !item.matched);
  return {
    coveragePercent: match.score,
    totalTargetKeywords: match.skills.length,
    matchedCount: matched.length,
    missingCount: missing.length,
    matchedKeywords: matched.map((item) => ({ keyword: item.skill, occurrences: item.mentionsInResume, required: item.required, evidence: item.evidence })),
    missingKeywords: missing.map((item) => item.skill),
    missingRequired: match.missingRequired,
    suggestions: [
      ...missing.filter((item) => item.required).map((item) => `The job requires ${item.skill}. If you have used it, say where.`),
      ...matched.filter((item) => item.evidence === 'implied').map((item) => `Name ${item.skill} directly. Your resume only implies it.`)
    ],
    ...(match.skills.length === 0 ? { note: 'The job description names no skill this tool recognises, so there is no score.' } : {})
  };
}

export default { generateKeywordHeatmap };
