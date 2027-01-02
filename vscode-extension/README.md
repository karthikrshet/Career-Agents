# Career Agents for VS Code

Job search, resume and interview specialists for the AI assistant you already use.

- **Career Agents: Add an Agent to This Project** writes the agent in the format your assistant reads: Copilot, Claude Code, Cursor, Codex, Gemini CLI, Windsurf, OpenCode, Qwen Code or Aider.
- **Career Agents: Open an Agent** shows an agent's prompt.
- The **MCP server** shows up in Copilot's tool list, with resume checks, live job search and an application tracker. It needs Node.js 22 or newer.

All agents are inside the extension. It sends nothing anywhere.

## Install

The extension is not in the Marketplace yet. Download `career-agents-vscode-19.1.0.vsix` from the [latest release](https://github.com/karthikrshet/Career-Agents/releases/latest), then run "Extensions: Install from VSIX" in VS Code.

Or build it from the source:

```bash
cd vscode-extension
npm install
npm run package
code --install-extension career-agents-vscode-19.1.0.vsix
```
