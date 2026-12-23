import type { Metadata } from "next";
import TOOLS from "../../../../../mcp/tools.json";
import SETUPS from "../../../../../mcp/setups.json";
import { CopyButton } from "@/components/app/copy-button";
import { Page, Panel, Tag } from "@/components/app/page";

export const metadata: Metadata = { title: "MCP server", description: "Use Career Agents inside Claude, Cursor, VS Code and other AI apps." };

const code = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value, null, 2));

export default function McpPage() {
  return (
    <Page title="MCP server" description="It runs on your computer and gives your AI app the career tools, live job search and every agent as a prompt. It needs Node.js 22 or newer.">
      <div className="space-y-4">
        <Panel title="Connect your app"><ul className="divide-y">{SETUPS.map(({ name, how, code: value }) => <li key={name} className="py-4 first:pt-0 last:pb-0"><div className="mb-2 flex items-center justify-between gap-3"><div><h3 className="font-medium">{name}</h3><p className="text-sm text-muted-foreground">{how}</p></div><CopyButton text={code(value)} /></div><pre className="overflow-x-auto rounded-lg border bg-muted p-3 text-sm"><code>{code(value)}</code></pre></li>)}</ul></Panel>
        <Panel title="Then ask"><ul className="list-disc space-y-1 pl-5 text-sm"><li>Save my resume from resume.pdf, then find remote Go jobs that fit it.</li><li>Is this posting still open? (with a Greenhouse, Lever or Ashby link)</li><li>Act as the system design coach and interview me.</li></ul></Panel>
        <Panel title={`${TOOLS.length} tools`} description="Tools that write to GitHub need GITHUB_TOKEN in the server's environment."><ul className="divide-y">{TOOLS.map((tool) => <li key={tool.name} className="py-3 first:pt-0 last:pb-0"><p className="flex flex-wrap items-center gap-2"><code className="font-mono text-sm">{tool.name}</code>{!tool.readOnly && <Tag tone="warn">makes changes</Tag>}</p><p className="mt-1 text-sm text-muted-foreground">{tool.description}</p></li>)}</ul></Panel>
      </div>
    </Page>
  );
}
