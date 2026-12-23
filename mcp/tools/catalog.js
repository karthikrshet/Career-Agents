/** Agents, workflows, companies, career paths and how they connect. */
import {
  agentPrompt, findById, listAgents, listCareerPaths, listCompanies, listWorkflows, readData, readPackageFile, searchAgents
} from '../../packages/core/registry.js';
import { recommend } from '../../packages/core/recommender.js';
import { canonicalSkill, skillAliases, skillCategory, skillSet } from '../../packages/core/skills.js';
import { readCompany } from '../../packages/pipeline/company-intel.js';
import { READ_ONLY, ToolError, required, schema, text } from './shared.js';

const brief = (agent) => ({ id: agent.id, name: agent.name, division: agent.division, description: agent.description, skills: agent.skills || [] });

function mustFind(items, id, kind) {
  const item = findById(items, id);
  if (!item) throw new ToolError(`There is no ${kind} called "${id}". Available: ${items.slice(0, 40).map((entry) => entry.id).join(', ')}`);
  return item;
}

function sections(markdown) {
  const result = {};
  let current = '';
  for (const line of markdown.split(/\r?\n/)) {
    const heading = line.match(/^#+\s+(.*)$/);
    if (heading) result[(current = heading[1].toLowerCase())] = [];
    else if (current && line.trim()) result[current].push(line.trim());
  }
  return result;
}

// Knowledge graph

let neighbours;
function graphIndex() {
  if (neighbours) return neighbours;
  const { nodes, edges } = readData('knowledge-graph.json');
  // An agent and a career path can share an id, so nodes are stored by id and type.
  const byId = new Map();
  for (const node of nodes) byId.set(node.id, [...(byId.get(node.id) || []), node]);
  const links = new Map();
  const link = (from, to, relation) => links.set(from, [...(links.get(from) || []), { id: to, relation }]);
  for (const edge of edges) {
    link(edge.source, edge.target, edge.relation);
    link(edge.target, edge.source, edge.relation);
  }
  neighbours = { nodes, byId, links };
  return neighbours;
}

function findNodes(query) {
  const wanted = query.toLowerCase().trim();
  const { nodes } = graphIndex();
  const exact = nodes.filter((node) => node.id === wanted || node.name.toLowerCase() === wanted);
  if (exact.length) return exact;
  const search = (terms) => nodes.filter((node) => terms.some((term) => term.length > 2 && node.name.toLowerCase().includes(term)));
  const found = search([wanted, ...skillAliases(wanted)]);
  // "PostgreSQL" is not in the catalog, but the SQL and database skills it belongs to are.
  return found.length ? found : search([...skillSet(query)].map((name) => name.toLowerCase()).concat(skillCategory(canonicalSkill(wanted) || '') === 'data' ? ['database'] : []));
}

function shortestPath(from, to) {
  const { byId, links } = graphIndex();
  const goal = new Set(findNodes(to).map((node) => node.id));
  const queue = findNodes(from).map((node) => [{ id: node.id, relation: 'start' }]);
  const seen = new Set(queue.map(([step]) => step.id));
  while (queue.length) {
    const path = queue.shift();
    const last = path.at(-1).id;
    if (goal.has(last)) return path.map((step) => ({ ...step, name: byId.get(step.id)[0].name, type: byId.get(step.id)[0].type }));
    for (const next of links.get(last) || []) {
      if (seen.has(next.id)) continue;
      seen.add(next.id);
      queue.push([...path, next]);
    }
  }
  return null;
}

function connections(entity) {
  const { byId, links } = graphIndex();
  const nodes = findNodes(entity).slice(0, 25);
  if (nodes.length === 0) throw new ToolError(`Nothing in the knowledge graph matches "${entity}".`);
  const found = { agent: new Map(), skill: new Map(), company: new Map(), 'career-path': new Map(), workflow: new Map(), bundle: new Map(), division: new Map() };
  const add = (node) => found[node.type]?.set(node.id, node.name);
  for (const node of nodes) {
    if (nodes.length > 1) add(node);
    for (const next of links.get(node.id) || []) for (const target of byId.get(next.id) || []) add(target);
  }
  // A skill connects to workflows and companies through the agents that teach it.
  for (const type of ['workflow', 'company', 'career-path']) {
    if (found[type].size > 0) continue;
    for (const agent of found.agent.keys()) for (const next of links.get(agent) || []) for (const target of byId.get(next.id) || []) if (target.type === type) add(target);
  }
  const names = (type) => [...found[type].values()].slice(0, 40);
  return { matched: nodes.map((node) => ({ id: node.id, name: node.name, type: node.type })), connected_agents: names('agent'), skills: names('skill'), companies: names('company'), paths: names('career-path'), workflows: names('workflow'), bundles: names('bundle'), divisions: names('division') };
}

export const catalogTools = [
  {
    name: 'search_agents',
    title: 'Search agents',
    description: 'Find specialist agents by keyword, skill, company or role. Returns ids to use with agent_details.',
    annotations: READ_ONLY,
    inputSchema: schema({ query: required('Keywords, for example "system design" or "react"'), division: text('Only this division'), limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Default 10' } }, ['query']),
    run: ({ query, division, limit = 10 }) => {
      const agents = searchAgents(query, { division, limit });
      return { query, count: agents.length, agents: agents.map(brief) };
    }
  },
  {
    name: 'agent_details',
    title: 'Get an agent',
    description: 'The full system prompt and metadata of one agent. Follow the prompt to act as that agent.',
    annotations: READ_ONLY,
    inputSchema: schema({ agentId: required('Agent id from search_agents') }, ['agentId']),
    run: ({ agentId }) => {
      const agent = findById(listAgents(), agentId);
      if (!agent) throw new ToolError(`There is no agent called "${agentId}". Similar: ${searchAgents(agentId.replace(/-/g, ' '), { limit: 5 }).map((item) => item.id).join(', ') || 'none'}`);
      return { ...brief(agent), prompt: agentPrompt(agent), full_metadata: agent };
    }
  },
  {
    name: 'recommend_agents',
    title: 'Recommend agents',
    description: 'Suggest agents, workflows and bundles for a set of skills, a role and a target company. Each one says why it was picked.',
    annotations: READ_ONLY,
    inputSchema: schema({ skills: { type: ['string', 'array'], items: { type: 'string' }, description: 'Skills as a list or separated by commas' }, experience: text('entry, mid, senior'), role: text('Target role'), company: text('Target company') }),
    run: ({ skills, experience, role, company }) => {
      const result = recommend({ skills, experience, role, company, limit: 10 });
      const list = (entries) => entries.map(({ item, reasons }) => ({ id: item.id, name: item.name, description: item.description, reasons }));
      return { recommended_agents: list(result.agents), recommended_workflows: list(result.workflows), recommended_bundles: list(result.bundles), confidence: result.confidence };
    }
  },
  {
    name: 'company_track',
    title: 'Company interview profile',
    description: 'Interview stages, skills, agents and resources for a company with a profile.',
    aliases: ['company_dossier'],
    annotations: READ_ONLY,
    inputSchema: schema({ company: required('Company name or id') }, ['company']),
    run: ({ company }) => {
      const data = readCompany(company);
      if (!data) return { company, found: false, message: `There is no profile for ${company}. Research its interview process on the web instead of guessing.`, available: listCompanies().map((item) => item.id) };
      return { company: data.name, id: data.id, found: true, interview_process: data.interview_process, stages: data.interview_process, skills: data.skills, competencies: data.skills, recommended_agents: data.agents, workflow: data.preparation_workflow, resources: data.resources };
    }
  },
  {
    name: 'career_path',
    title: 'Career path',
    description: 'Skills, agents and workflows for a role such as ai-engineer or product-manager.',
    annotations: READ_ONLY,
    inputSchema: schema({ careerPath: required('Career path id or name') }, ['careerPath']),
    run: ({ careerPath }) => {
      const path = mustFind(listCareerPaths(), careerPath, 'career path');
      return { id: path.id, name: path.name, description: path.description, skills: path.core_skills, recommended_agents: path.recommended_agents, recommended_workflows: path.recommended_workflows };
    }
  },
  {
    name: 'workflow_lookup',
    title: 'Get a workflow',
    description: 'The steps, prerequisites and agents of a workflow such as ats-optimization or salary-negotiation.',
    annotations: READ_ONLY,
    inputSchema: schema({ workflow: required('Workflow id or name') }, ['workflow']),
    run: ({ workflow }) => {
      const item = mustFind(listWorkflows(), workflow, 'workflow');
      const parts = sections(readPackageFile(item.filename));
      const steps = (parts['step-by-step execution plan'] || []).filter((line) => /^\d+\./.test(line)).map((line) => line.replace(/^\d+\.\s*/, ''));
      return { id: item.id, name: item.name, description: item.description, steps, prerequisites: item.prerequisites, agents: item.recommended_agents, success_metrics: (parts['kpis / success metrics'] || []).map((line) => line.replace(/^[-*]\s*/, '')) };
    }
  },
  {
    name: 'knowledge_graph',
    title: 'Explore connections',
    description: 'How agents, skills, companies, career paths and workflows connect. Give one entity, or two as "path from X to Y".',
    annotations: READ_ONLY,
    inputSchema: schema({ entity: required('An entity such as "PostgreSQL", or "path from Salesforce to GraphQL"') }, ['entity']),
    run: ({ entity }) => {
      const route = entity.match(/\bfrom\s+(.+?)\s+to\s+(.+?)[?.]?$/i);
      if (route) {
        const path = shortestPath(route[1], route[2]);
        return { entity, path_found: Boolean(path), path: path || [], explanation: path ? path.map((step) => step.name).join(' -> ') : `Nothing connects ${route[1]} and ${route[2]}.` };
      }
      const subject = entity.replace(/^(?:show|list|find|which|what)?\s*(?:me\s+)?(?:all\s+)?(?:workflows|companies|agents|skills|(?:career\s+)?paths)?\s*(?:are\s+)?(?:related to|requiring|that require|require|connected to|for|with|using)\s+/i, '').replace(/[?.]$/, '');
      return { entity: subject, ...connections(subject) };
    }
  }
];
