import { readFile } from "node:fs/promises";
import * as path from "node:path";
import * as vscode from "vscode";
import { buildToolFile, TOOLS } from "../../packages/core/install.js";

interface Agent {
  id: string;
  name: string;
  division: string;
  description: string;
  prompt: string;
}

let agents: Promise<Agent[]> | undefined;

async function pickAgent(context: vscode.ExtensionContext, placeHolder: string): Promise<Agent | undefined> {
  agents ??= readFile(path.join(context.extensionPath, "dist", "agents.json"), "utf8").then((text) => JSON.parse(text) as Agent[]);
  const list = await agents;
  const picked = await vscode.window.showQuickPick(list.map((agent) => ({ label: agent.name, description: agent.division, detail: agent.description, agent })), { placeHolder, matchOnDescription: true, matchOnDetail: true });
  return picked?.agent;
}

async function open(context: vscode.ExtensionContext) {
  const agent = await pickAgent(context, "Which agent do you want to read?");
  if (!agent) return;
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument({ language: "markdown", content: agent.prompt }));
}

async function add(context: vscode.ExtensionContext) {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) return void vscode.window.showErrorMessage("Open a folder first. The agent is added to it.");
  const folder = folders.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick();
  if (!folder) return;
  const agent = await pickAgent(context, "Which agent do you want to add?");
  if (!agent) return;
  const tool = await vscode.window.showQuickPick(Object.entries(TOOLS).map(([id, item]) => ({ id, label: (item as { label: string }).label, description: (item as { file: (id: string) => string }).file(agent.id) })), { placeHolder: "Which assistant should use it?" });
  if (!tool) return;

  const output = buildToolFile(agent, agent.prompt, tool.id) as { file: string; content: string; next: string };
  const target = vscode.Uri.joinPath(folder.uri, output.file);
  const current = await vscode.workspace.fs.readFile(target).then((bytes) => new TextDecoder().decode(bytes), () => undefined);
  if (current !== undefined && current !== output.content) {
    const answer = await vscode.window.showWarningMessage(`${output.file} already exists and is different.`, { modal: true }, "Replace");
    if (answer !== "Replace") return;
  }
  await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(output.content));
  if ((await vscode.window.showInformationMessage(`${agent.name} is in ${output.file}. ${output.next}`, "Open file")) === "Open file") await vscode.window.showTextDocument(target);
}

export function activate(context: vscode.ExtensionContext) {
  const command = (name: string, run: (context: vscode.ExtensionContext) => Promise<unknown>) =>
    vscode.commands.registerCommand(name, () => run(context).catch((error: Error) => vscode.window.showErrorMessage(`Career Agents: ${error.message}`)));
  context.subscriptions.push(command("careerAgents.open", open), command("careerAgents.add", add));

  // Some editors built on VS Code do not have this part of its API.
  if (typeof vscode.lm?.registerMcpServerDefinitionProvider === "function") {
    context.subscriptions.push(
      vscode.lm.registerMcpServerDefinitionProvider("careerAgents.mcp", {
        provideMcpServerDefinitions: () => [new vscode.McpStdioServerDefinition("Career Agents", process.platform === "win32" ? "npx.cmd" : "npx", ["-y", "career-agents", "mcp"], {}, context.extension.packageJSON.version)],
      })
    );
  }
}
