/** `career-agents roadmap`: a 90-day plan from the company profile and, if given, your skill gaps. */
import { CompanyIntel, listCompanies } from '../pipeline/company-intel.js';
import { findById, listWorkflows } from './registry.js';
import { matchResumeToJob } from '../resume/analyze.js';
import { c, exportsPath, fail, slug, writeOutput } from './output.js';

/** @param {{ resume?: object|null, jobDescription?: string }} [options] */
export function buildRoadmap(company, { resume = null, jobDescription = '' } = {}) {
  const profile = CompanyIntel.getProfile(company);
  const gaps = resume && jobDescription ? matchResumeToJob(resume, jobDescription).missing : [];
  const focus = [...gaps, ...profile.requiredSkills].slice(0, 6);
  const workflow = profile.workflow ? findById(listWorkflows(), profile.workflow) : null;
  return {
    company: profile.name,
    basedOn: [profile.found ? 'company profile' : null, gaps.length ? 'your resume and the job description' : null].filter(Boolean),
    plan30: [
      ...focus.slice(0, 3).map((skill) => `Study ${skill} and finish one exercise or small build for it.`),
      'Update your resume so each bullet names an action and a result.'
    ],
    plan60: [
      ...focus.slice(3, 6).map((skill) => `Practise ${skill} twice a week.`),
      'Finish one project that shows the skills above and publish it.',
      ...(workflow ? [`Follow the workflow "${workflow.name}" (career-agents workflows).`] : [])
    ],
    plan90: [
      ...(profile.interviewStages.length ? profile.interviewStages.map((stage) => `Rehearse: ${stage}`) : ['Ask the recruiter for the interview stages and rehearse each one.']),
      'Do two timed mock interviews a week.',
      'Apply, and follow up after seven days.'
    ],
    agents: profile.agents
  };
}

export function generateCompanyRoadmap(company, options) {
  const report = buildRoadmap(company, options);
  return { report, filePath: writeOutput(exportsPath('reports', `${slug(company, 'company')}-roadmap.json`), JSON.stringify(report, null, 2)) };
}

export function runRoadmapCLI(company) {
  if (!company) return fail(`Usage: career-agents roadmap <company>\nCompanies with a profile: ${listCompanies().join(', ')}`);
  const { report, filePath } = generateCompanyRoadmap(company);
  console.log(`\n${c.bold}90-day plan for ${report.company}${c.reset}`);
  if (!report.basedOn.length) console.log(`${c.yellow}There is no profile for this company, so the plan is general.${c.reset}`);
  for (const [title, steps] of [['Days 1 to 30', report.plan30], ['Days 31 to 60', report.plan60], ['Days 61 to 90', report.plan90]]) {
    console.log(`\n${c.bold}${title}${c.reset}`);
    steps.forEach((step) => console.log(`  - ${step}`));
  }
  if (report.agents.length) console.log(`\nAgents: ${report.agents.join(', ')}`);
  console.log(`\nSaved to ${filePath}\n`);
}
