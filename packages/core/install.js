/** Writes an agent in the format each coding tool reads, inside the current project. */
import fs from 'fs';
import path from 'path';

const quote = (value) => JSON.stringify(String(value).replace(/\s+/g, ' ').trim());
const withFrontmatter = (fields, body) => `---\n${Object.entries(fields).map(([name, value]) => `${name}: ${typeof value === 'boolean' ? value : quote(value)}`).join('\n')}\n---\n\n${body}\n`;

export const stripFrontmatter = (text) => String(text).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();

export const TOOLS = {
  'claude-code': {
    label: 'Claude Code',
    file: (id) => `.claude/agents/${id}.md`,
    content: (agent, body) => withFrontmatter({ name: agent.id, description: agent.description }, body),
    next: (id) => `In Claude Code, ask: "Use the ${id} agent to ..."`
  },
  cursor: {
    label: 'Cursor',
    file: (id) => `.cursor/rules/${id}.mdc`,
    content: (agent, body) => withFrontmatter({ description: agent.description, alwaysApply: false }, body),
    next: (id) => `In Cursor chat, mention @${id}`
  },
  copilot: {
    label: 'GitHub Copilot',
    file: (id) => `.github/prompts/${id}.prompt.md`,
    content: (agent, body) => withFrontmatter({ description: agent.description }, body),
    next: (id) => `In Copilot Chat, type /${id}`
  },
  'gemini-cli': {
    label: 'Gemini CLI',
    file: (id) => `.gemini/commands/${id}.toml`,
    content: (agent, body) => `description = ${quote(agent.description)}\nprompt = ${JSON.stringify(`${body}\n\nTask: {{args}}`)}\n`,
    next: (id) => `In Gemini CLI, type /${id} followed by your request`
  },
  windsurf: {
    label: 'Windsurf',
    file: (id) => `.windsurf/rules/${id}.md`,
    content: (agent, body) => withFrontmatter({ trigger: 'manual', description: agent.description }, body),
    next: (id) => `In Windsurf, mention @${id}`
  },
  codex: {
    label: 'Codex',
    file: (id) => `.agents/skills/${id}/SKILL.md`,
    content: (agent, body) => withFrontmatter({ name: agent.id, description: agent.description }, body),
    next: (id) => `In Codex, type $${id}`
  },
  opencode: {
    label: 'OpenCode',
    file: (id) => `.opencode/agents/${id}.md`,
    content: (agent, body) => withFrontmatter({ description: agent.description, mode: 'all' }, body),
    next: (id) => `In OpenCode, mention @${id}`
  },
  qwen: {
    label: 'Qwen Code',
    file: (id) => `.qwen/agents/${id}.md`,
    content: (agent, body) => withFrontmatter({ name: agent.id, description: agent.description }, body),
    next: (id) => `In Qwen Code, ask for the ${id} agent`
  },
  aider: {
    label: 'Aider',
    file: (id) => `.aider/agents/${id}.md`,
    content: (agent, body) => `${body}\n`,
    next: (id) => `Start Aider with: aider --read .aider/agents/${id}.md`
  }
};

/** @returns {{ file: string, content: string, next: string }} What would be written, relative to the project. */
export function buildToolFile(agent, prompt, tool) {
  if (!Object.hasOwn(TOOLS, tool)) throw new Error(`Unknown tool "${tool}". Use one of: ${Object.keys(TOOLS).join(', ')}.`);
  const target = TOOLS[tool];
  return { file: target.file(agent.id), content: target.content(agent, stripFrontmatter(prompt)), next: target.next(agent.id) };
}

export function installAgent(agent, prompt, tool, { directory = process.cwd(), force = false } = {}) {
  const output = buildToolFile(agent, prompt, tool);
  const file = path.join(directory, output.file);
  if (!force && fs.existsSync(file) && fs.readFileSync(file, 'utf8') !== output.content) {
    throw new Error(`${output.file} already exists and is different. Add --force to replace it.`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, output.content, 'utf8');
  return { ...output, path: file };
}
