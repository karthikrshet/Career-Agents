/** Suggests agents, workflows and bundles for a person's skills and target. */
import { listBundles, listAgents, listCareerPaths, listCompanies, listWorkflows, findById } from './registry.js';
import { canonicalSkill, skillSet } from './skills.js';
import { roleFor } from '../resume/role-skills.js';
import { c } from './output.js';

const listOf = (value) => (Array.isArray(value) ? value : String(value || '').split(',')).map((item) => String(item).trim()).filter(Boolean);

/**
 * @param {{ skills?: string|string[], experience?: string, company?: string, role?: string, limit?: number }} input
 * @returns Items with the reasons they were picked. Items that match nothing are left out.
 */
export function recommend({ skills = [], experience = '', company = '', role = '', limit = 5 } = {}) {
  const wanted = new Set(listOf(skills).map((skill) => (canonicalSkill(skill) || skill).toLowerCase()));
  const target = findById(listCompanies(), company);
  const path = role ? findById(listCareerPaths(), role) || findById(listCareerPaths(), roleFor(role).id) : null;
  const roleWords = role.toLowerCase().split(/[\s-]+/).filter((word) => word.length > 2 && !['engineer', 'developer', 'senior', 'junior', 'staff', 'the'].includes(word));
  const level = experience.toLowerCase();

  const rank = (items, scoreItem, count = limit) => items
    .map((item) => {
      const reasons = [];
      const score = scoreItem(item, (points, reason) => {
        reasons.push(reason);
        return points;
      });
      return { item, score, reasons };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.item.popularity_score || 0) - (a.item.popularity_score || 0))
    .slice(0, count);

  const agents = rank(listAgents(), (agent, add) => {
    let score = 0;
    const text = `${agent.name} ${(agent.skills || []).join(', ')} ${agent.description}`;
    const shared = [...skillSet(text)].filter((skill) => wanted.has(skill.toLowerCase()));
    if (shared.length) score += add(Math.min(4, shared.length) * 4, `covers ${shared.slice(0, 3).join(', ')}`);
    if (target && (agent.companies?.some((name) => name.toLowerCase() === target.id || name.toLowerCase() === target.name.toLowerCase()) || target.agents?.includes(agent.id))) score += add(12, `prepares for ${target.name}`);
    if (path?.recommended_agents?.includes(agent.id)) score += add(10, `part of the ${path.name} path`);
    if (roleWords.length && roleWords.every((word) => `${agent.id} ${agent.name}`.toLowerCase().includes(word))) score += add(8, `matches ${role}`);
    if (score > 0 && level && agent.experience_level?.toLowerCase() === level) score += add(2, `${agent.experience_level} level`);
    return score;
  });
  const chosen = new Set(agents.map((entry) => entry.item.id));
  const workflows = rank(listWorkflows(), (workflow, add) => {
    let score = 0;
    if (path?.recommended_workflows?.includes(workflow.id)) score += add(8, `part of the ${path.name} path`);
    if (target?.workflows?.includes(workflow.id)) score += add(8, `used for ${target.name}`);
    const shared = (workflow.recommended_agents || []).filter((id) => chosen.has(id)).length;
    if (shared) score += add(shared * 2, `uses ${shared} of these agents`);
    return score;
  }, 3);
  const bundles = rank(listBundles(), (bundle, add) => {
    let score = 0;
    const shared = (bundle.agents || []).filter((id) => chosen.has(typeof id === 'string' ? id : id.id)).length;
    if (shared) score += add(shared * 3, `contains ${shared} of these agents`);
    if (path && bundle.career_paths?.includes(path.id)) score += add(6, `made for ${path.name}`);
    if (target && bundle.companies?.some((name) => name.toLowerCase() === target.id)) score += add(6, `covers ${target.name}`);
    return score;
  }, 3);

  // How much of the question was answered: skills, company and role each count once when given.
  const asked = [wanted.size > 0, Boolean(company), Boolean(role)].filter(Boolean).length;
  const used = [agents.some((entry) => entry.reasons.some((reason) => reason.startsWith('covers'))), Boolean(target), Boolean(path)].filter(Boolean).length;
  return { agents, workflows, bundles, careerPath: path, company: target, confidence: asked ? Math.min(100, Math.round((used / asked) * 100)) : 0 };
}

export function recommendProfile(skills, experience, company, role) {
  const result = recommend({ skills, experience, company, role });
  const section = (title, entries, color) => {
    if (!entries.length) return;
    console.log(`\n${c.bold}${title}${c.reset}`);
    entries.forEach(({ item, reasons }) => console.log(`  ${color}${item.id}${c.reset}  ${item.name}\n    ${c.gray}${reasons.join('; ')}${c.reset}`));
  };
  if (!result.agents.length) {
    console.log('\nNothing matched. Try broader skills, or: career-agents search <keyword>\n');
    return result;
  }
  section('Agents', result.agents, c.green);
  section('Workflows', result.workflows, c.cyan);
  section('Bundles', result.bundles, c.magenta);
  console.log(`\nStart one with: career-agents run ${result.agents[0].item.id}\n`);
  return result;
}
