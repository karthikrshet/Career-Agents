# Career Agents for VS Code

Job search, resume and interview specialists for the AI assistant you already use.

- **Career Agents: Add an Agent to This Project** writes the agent in the format your assistant reads: Copilot, Claude Code, Cursor, Codex, Gemini CLI, Windsurf, OpenCode, Qwen Code or Aider.
- **Career Agents: Open an Agent** shows an agent's prompt.
- The **MCP server** shows up in Copilot's tool list, with resume checks, live job search and an application tracker. It needs Node.js 20 or newer.

All agents are inside the extension. It sends nothing anywhere.

## Install

The extension is not in the Marketplace yet. Build it from the source:

```bash
cd vscode-extension
npm install
npm run package
code --install-extension career-agents-vscode-19.0.0.vsix
```
