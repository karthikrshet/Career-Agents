/** Read access to the agents, workflows, companies and other data shipped in this package. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { skillAliases } from './skills.js';

export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const packageVersion = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')).version;

const cache = new Map();

/** Reads a JSON file of the package once. */
export function readData(name) {
  if (!cache.has(name)) cache.set(name, JSON.parse(fs.readFileSync(path.join(packageRoot, name), 'utf8')));
  return cache.get(name);
}

export const listAgents = () => readData('career-agents.json').agents;
export const listWorkflows = () => readData('workflow-registry.json').workflows;
export const listCareerPaths = () => readData('career-paths.json').career_paths;
export const listCompanies = () => readData('companies.json').companies;
export const listTemplates = () => readData('resume-templates.json').templates;
export const listBundles = () => readData('career-agents.json').bundles || [];
export const listDivisions = () => readData('divisions.json').divisions;

const key = (value) => String(value || '').toLowerCase().trim().replace(/[\s_]+/g, '-');

/** Finds an entry by id, or by name. */
export function findById(items, value) {
  const wanted = key(value);
  return items.find((item) => item.id === wanted) || items.find((item) => key(item.name) === wanted) || null;
}

/** Full text of a file named in a registry. Paths outside the package are refused. */
export function readPackageFile(relative) {
  const file = path.resolve(packageRoot, relative);
  if (!file.startsWith(packageRoot + path.sep)) throw new Error('That path is outside the package.');
  return fs.readFileSync(file, 'utf8');
}

export const agentPrompt = (agent) => readPackageFile(agent.filename);

function terms(query) {
  return String(query || '').toLowerCase().split(/[\s,]+/).map((word) => word.replace(/^[^\p{L}\p{N}.#+]+|[^\p{L}\p{N}#+]+$/gu, '')).filter((word) => word.length > 1)
    .map((word) => [word, ...skillAliases(word)]);
}

const contains = (text, forms) => forms.some((form) => (form.length <= 3 ? new RegExp(`(?<![\\w])${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i').test(text) : text.includes(form)));

/** Ranks agents for a free-text query. "reactjs" and "react.js" find the same agents as "react". */
export function searchAgents(query, { division = '', limit = 20 } = {}) {
  const wanted = terms(query);
  const exact = key(query);
  return listAgents()
    .filter((agent) => !division || agent.division === key(division))
    .map((agent) => {
      const id = agent.id.replace(/-/g, ' ');
      const name = agent.name.toLowerCase();
      const skills = (agent.skills || []).join(' | ').toLowerCase();
      const rest = `${agent.description} ${(agent.tags || []).join(' ')} ${agent.division} ${(agent.companies || []).join(' ')}`.toLowerCase();
      let score = agent.id === exact ? 100 : 0;
      let matched = 0;
      for (const forms of wanted) {
        const points = contains(name, forms) || contains(id, forms) ? 10 : contains(skills, forms) ? 5 : contains(rest, forms) ? 2 : 0;
        if (points) matched++;
        score += points;
      }
      return { agent, score, matched };
    })
    .filter((item) => wanted.length === 0 || item.score > 0)
    .sort((a, b) => b.matched - a.matched || b.score - a.score || a.agent.name.localeCompare(b.agent.name))
    .slice(0, limit)
    .map((item) => item.agent);
}
