/** Catalog search. No Node APIs, so it also runs in the web app and the extension. */
import { skillAliases } from './skills.js';
import { trimEndMatching } from './text.js';

const key = (value) => String(value || '').toLowerCase().trim().replace(/[\s_]+/g, '-');

function terms(query) {
  return String(query || '').toLowerCase().split(/[\s,]+/).map((word) => trimEndMatching(word.replace(/^[^\p{L}\p{N}.#+]+/u, ''), /[^\p{L}\p{N}#+]/u)).filter((word) => word.length > 1)
    .map((word) => [word, ...skillAliases(word)]);
}

const contains = (text, forms) => forms.some((form) => (form.length <= 3 ? new RegExp(`(?<![\\w])${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i').test(text) : text.includes(form)));

/** Ranks agents for a free-text query. "reactjs" and "react.js" find the same agents as "react". */
export function rankAgents(agents, query, { division = '', limit = 20 } = {}) {
  const wanted = terms(query);
  const exact = key(query);
  return agents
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
