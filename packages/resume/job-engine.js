/** `career-agents jobs <resume>`: live openings ranked by the skills in a resume. */
import { searchJobs } from '../jobs/boards.js';
import { analyzeResume } from './analyze.js';
import { parseResumeFile, resumeToText } from './file-parser.js';
import { c, fail } from '../core/output.js';

export async function matchJobsForResume(resumePath, { query, limit = 10, fetchImpl } = {}) {
  const resume = await parseResumeFile(resumePath);
  const analysis = analyzeResume(resume);
  // Without a query, search for the latest job title, then for the first skill.
  const search = query || resume.experience[0]?.role.replace(/\b(senior|sr\.?|junior|jr\.?|lead|staff|principal|intern)\b/gi, '').trim() || analysis.skills[0] || '';
  if (!search) throw new Error('The resume shows no job title or skill to search for. Pass --query.');
  const result = await searchJobs({ query: search, resumeText: resumeToText(resume), limit, fetchImpl });
  return { query: search, ...result, bestMatch: result.jobs[0] || null };
}

export async function runJobMatchCLI(filePath, options = {}) {
  if (!filePath) return fail('Usage: career-agents jobs <resume-file> [--query <keywords>]');
  const result = await matchJobsForResume(filePath, { query: options.query });
  result.sources.filter((source) => !source.ok).forEach((source) => console.log(`${c.yellow}${source.source}: ${source.error}${c.reset}`));
  if (result.sources.every((source) => !source.ok)) return fail('No job source could be reached.');
  console.log(`\n${c.bold}${result.total} open jobs for "${result.query}"${c.reset}`);
  result.jobs.forEach((job, index) => {
    console.log(`\n  ${index + 1}. ${job.match ? `${c.green}${job.match.score}%${c.reset} ` : ''}${c.bold}${job.title}${c.reset}, ${job.company}`);
    if (job.salary) console.log(`     Pay: ${job.salary}`);
    if (job.match?.missing.length) console.log(`     Not on your resume: ${job.match.missing.slice(0, 5).join(', ')}`);
    console.log(`     ${c.gray}${job.url}${c.reset}`);
  });
  console.log();
}
