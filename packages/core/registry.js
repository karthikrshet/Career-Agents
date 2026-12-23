/** Read access to the agents, workflows, companies and other data shipped in this package. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { rankAgents } from './search.js';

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

/** Ranks agents for a free-text query. */
export const searchAgents = (query, options) => rankAgents(listAgents(), query, options);
