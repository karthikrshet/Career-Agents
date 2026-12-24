/** The agent catalog, bundled at build time. Prompts are read from the repository's Markdown files. */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import data from "../../../../career-agents.json";
import { rankAgents } from "../../../../packages/core/search.js";

export interface Agent {
  id: string;
  name: string;
  division: string;
  description: string;
  filename: string;
  skills: string[];
  companies: string[];
  related_agents: string[];
  difficulty: string;
  experience_level: string;
  emoji: string;
  tags: string[];
}

/** Newer entries leave out the optional lists, so they get empty ones here. */
export const agents = (data.agents as unknown as (Partial<Agent> & Pick<Agent, "id" | "name" | "division" | "description" | "filename">)[]).map((agent): Agent => ({ skills: [], companies: [], related_agents: [], difficulty: "", experience_level: "", emoji: "", tags: [], ...agent }));
export const divisions = data.divisions as unknown as { division: string; name: string; description: string; count: number }[];
export const version = data.version;

export const findAgent = (id: string) => agents.find((agent) => agent.id === id);
export const searchAgents = (query: string, options?: { division?: string; limit?: number }) => rankAgents(agents, query, options) as Agent[];

const root = process.env.CAREER_AGENTS_ROOT || path.join(process.cwd(), "..", "..");

export async function agentPrompt(agent: Agent): Promise<string> {
  // The file name comes from the bundled registry, never from a request.
  const text = await readFile(path.join(/* turbopackIgnore: true */ root, agent.filename), "utf8");
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
}

export const publicAgent = ({ id, name, division, description, skills, companies, related_agents, difficulty, experience_level, emoji, tags }: Agent) => ({ id, name, division, description, skills, companies, related_agents, difficulty, experience_level, emoji, tags });
