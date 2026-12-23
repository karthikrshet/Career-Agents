/**
 * The library behind `import ... from 'career-agents'`.
 * The catalog and every check work offline. Only the job search and GitHub functions use the network.
 */
import { agentPrompt, findById, listAgents, listCareerPaths, listCompanies, listDivisions, listTemplates, listWorkflows, packageVersion, searchAgents } from '../packages/core/registry.js';
import { stripFrontmatter } from '../packages/core/install.js';

export { listAgents, listCareerPaths, listCompanies, listDivisions, listTemplates, listWorkflows, searchAgents, packageVersion as version };
export { buildToolFile, installAgent, TOOLS } from '../packages/core/install.js';
export { detectSkills, parseJobDescription } from '../packages/core/skills.js';
export { emptyResume, normalizeResume, parseResumeText, resumeToText } from '../packages/resume/parse.js';
export { analyzeResume, matchResumeToJob, reviewBullet } from '../packages/resume/analyze.js';
export { parseResumeFile } from '../packages/resume/file-parser.js';
export { analyzeLinkedinText } from '../packages/linkedin/analyze.js';
export { fetchGithubProfile, scoreGithubProfile } from '../packages/github/profile.js';
export { checkPosting, listJobs, searchJobs } from '../packages/jobs/boards.js';

/** One agent with its full prompt, or null. */
export function getAgent(id) {
  const agent = findById(listAgents(), id);
  return agent ? { ...agent, prompt: stripFrontmatter(agentPrompt(agent)) } : null;
}

/** Kept for code written for version 18. The functions above do the same. */
export class CareerAgentsSDK {
  async listAgents() {
    return listAgents();
  }
  async getAgent(id) {
    const agent = getAgent(id);
    if (!agent) throw new Error(`There is no agent "${id}".`);
    return agent;
  }
  async search(query) {
    return searchAgents(query);
  }
}
