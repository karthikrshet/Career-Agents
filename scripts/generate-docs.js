// Writes the documents that list things from the code: mcp/tools.json, docs/MCP.md, docs/INTEGRATIONS.md and docs/AGENTS.md.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS } from '../mcp/server.js';
import { TOOLS as ASSISTANTS } from '../packages/core/install.js';
import { listAgents, listDivisions } from '../packages/core/registry.js';

const GENERATED = '<!-- Written by scripts/generate-docs.js. Change that file, then run: npm run generate -->\n\n';
const cell = (text) => String(text).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n');

export const toolList = () => TOOLS.map(({ name, title, description, annotations }) => ({ name, title, description, readOnly: annotations.readOnlyHint }));

export function mcpGuide() {
  const setups = JSON.parse(fs.readFileSync(new URL('../mcp/setups.json', import.meta.url), 'utf8'));
  const code = (value) => (typeof value === 'string' ? `\`\`\`bash\n${value}\n\`\`\`` : `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``);
  return `${GENERATED}# MCP server

The server runs on your computer and gives your AI app ${TOOLS.length} career tools and every agent as a prompt. It needs Node.js 22 or newer.

npm may still give you version 18, which does not have everything that is described here. If \`npx career-agents --version\` starts with 18, write \`github:karthikrshet/Career-Agents\` in place of the package name \`career-agents\`.

## Connect your app

${setups.map(({ name, how, code: value }) => `### ${name}\n\n${how}\n\n${code(value)}`).join('\n\n')}

On Windows, some apps need \`cmd\` as the command and \`["/c", "npx", "-y", "career-agents", "mcp"]\` as its arguments.

## Things to ask

- Save my resume from resume.pdf, then find remote Go jobs that fit it.
- Is this posting still open? (with a Greenhouse, Lever, Ashby, Workable or SmartRecruiters link)
- What does my resume miss for this job?
- Act as the system design coach and interview me.

## Tools

${table(['Tool', 'What it does', 'Changes something'], toolList().map((tool) => [`\`${tool.name}\``, tool.description, tool.readOnly ? 'No' : 'Yes']))}

## Settings

The server reads these from its environment. All are optional.

- \`GITHUB_TOKEN\`: needed by the tools that write to GitHub, and raises GitHub's limit for profile checks.
- \`CAREER_AGENTS_OUTPUT_DIR\`: the only folder where files are written. The default is \`exports\` in the data folder.
- \`CAREER_AGENTS_HOME\`: where your resume and applications are kept.

Nothing is sent to us. Job searches go to the job boards, and GitHub checks go to GitHub.
`;
}

export function integrationsGuide() {
  return `${GENERATED}# Use an agent in your coding assistant

One command writes an agent into your project, in the format your assistant reads:

\`\`\`bash
npx career-agents use rag-architect claude-code
\`\`\`

It does not replace a file that you changed, unless you add \`--force\`. \`npx career-agents search <words>\` finds agents, and [the list](./AGENTS.md) shows them all.

${table(['Assistant', 'Name in the command', 'File', 'Then'], Object.entries(ASSISTANTS).map(([id, item]) => [item.label, `\`${id}\``, `\`${item.file('<agent>')}\``, item.next('&lt;agent&gt;')]))}

To use the tools as well, not only the prompts, [connect the MCP server](./MCP.md). In VS Code, [the extension](../vscode-extension/README.md) does both.

In a chat app such as ChatGPT or Claude, run \`npx career-agents launcher <agent>\`. It copies the prompt and opens the app.
`;
}

export function agentsList() {
  const agents = listAgents();
  const part = (division) => {
    const own = agents.filter((agent) => agent.division === division.division);
    return `## ${division.name}\n\n${division.description}\n\n${table(['Agent', 'What it does'], own.map((agent) => [`[${agent.name}](../${agent.filename})<br>\`${agent.id}\``, agent.description]))}`;
  };
  return `${GENERATED}# All ${agents.length} agents

Each agent is a Markdown file with a detailed prompt. Use one with \`npx career-agents run <id>\`, or [add it to your assistant](./INTEGRATIONS.md).

${listDivisions().map(part).join('\n\n')}
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const write = (file, text) => fs.writeFileSync(new URL(`../${file}`, import.meta.url), text);
  write('mcp/tools.json', `${JSON.stringify(toolList(), null, 2)}\n`);
  write('docs/MCP.md', mcpGuide());
  write('docs/INTEGRATIONS.md', integrationsGuide());
  write('docs/AGENTS.md', agentsList());
  console.log(`Wrote the documents for ${toolList().length} tools and ${listAgents().length} agents.`);
}
