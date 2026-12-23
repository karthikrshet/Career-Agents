import type { Metadata } from "next";
import TOOLS from "../../../../../mcp/tools.json";
import { CopyButton } from "@/components/app/copy-button";
import { Page, Panel, Tag } from "@/components/app/page";

export const metadata: Metadata = { title: "MCP server", description: "Use Career Agents inside Claude, Cursor, VS Code and other AI apps." };

const json = JSON.stringify({ mcpServers: { "career-agents": { command: "npx", args: ["-y", "career-agents", "mcp"] } } }, null, 2);
const SETUPS: [string, string, string][] = [
  ["Claude Code", "Run this in a terminal.", "claude mcp add career-agents -- npx -y career-agents mcp"],
  ["Claude Desktop", "Add this in Settings, Developer, Edit Config. Then restart Claude.", json],
  ["Cursor", "Save this as .cursor/mcp.json in your project.", json],
  ["VS Code", "Save this as .vscode/mcp.json in your project.", JSON.stringify({ servers: { "career-agents": { command: "npx", args: ["-y", "career-agents", "mcp"] } } }, null, 2)],
  ["Codex", "Run this in a terminal.", "codex mcp add career-agents -- npx -y career-agents mcp"],
];

export default function McpPage() {
  return (
    <Page title="MCP server" description="It runs on your computer and gives your AI app the career tools, live job search and every agent as a prompt. It needs Node.js 20 or newer.">
      <div className="space-y-4">
        <Panel title="Connect your app"><ul className="divide-y">{SETUPS.map(([name, how, code]) => <li key={name} className="py-4 first:pt-0 last:pb-0"><div className="mb-2 flex items-center justify-between gap-3"><div><h3 className="font-medium">{name}</h3><p className="text-sm text-muted-foreground">{how}</p></div><CopyButton text={code} /></div><pre className="overflow-x-auto rounded-lg border bg-muted p-3 text-sm"><code>{code}</code></pre></li>)}</ul></Panel>
        <Panel title="Then ask"><ul className="list-disc space-y-1 pl-5 text-sm"><li>Save my resume from resume.pdf, then find remote Go jobs that fit it.</li><li>Is this posting still open? (with a Greenhouse, Lever or Ashby link)</li><li>Act as the system design coach and interview me.</li></ul></Panel>
        <Panel title={`${TOOLS.length} tools`} description="Tools that write to GitHub need GITHUB_TOKEN in the server's environment."><ul className="divide-y">{TOOLS.map((tool) => <li key={tool.name} className="py-3 first:pt-0 last:pb-0"><p className="flex flex-wrap items-center gap-2"><code className="font-mono text-sm">{tool.name}</code>{!tool.readOnly && <Tag tone="warn">makes changes</Tag>}</p><p className="mt-1 text-sm text-muted-foreground">{tool.description}</p></li>)}</ul></Panel>
      </div>
    </Page>
  );
}
