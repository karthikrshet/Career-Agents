<!-- Written by scripts/generate-docs.js. Change that file, then run: npm run generate -->

# Use an agent in your coding assistant

One command writes an agent into your project, in the format your assistant reads:

```bash
npx career-agents use rag-architect claude-code
```

It does not replace a file that you changed, unless you add `--force`. `npx career-agents search <words>` finds agents, and [the list](./AGENTS.md) shows them all.

| Assistant | Name in the command | File | Then |
| --- | --- | --- | --- |
| Claude Code | `claude-code` | `.claude/agents/<agent>.md` | In Claude Code, ask: "Use the \<agent\> agent to ..." |
| Cursor | `cursor` | `.cursor/rules/<agent>.mdc` | In Cursor chat, mention @\<agent\> |
| GitHub Copilot | `copilot` | `.github/prompts/<agent>.prompt.md` | In Copilot Chat, type /\<agent\> |
| Gemini CLI | `gemini-cli` | `.gemini/commands/<agent>.toml` | In Gemini CLI, type /\<agent\> followed by your request |
| Windsurf | `windsurf` | `.windsurf/rules/<agent>.md` | In Windsurf, mention @\<agent\> |
| Codex | `codex` | `.agents/skills/<agent>/SKILL.md` | In Codex, type $\<agent\> |
| OpenCode | `opencode` | `.opencode/agents/<agent>.md` | In OpenCode, mention @\<agent\> |
| Qwen Code | `qwen` | `.qwen/agents/<agent>.md` | In Qwen Code, ask for the \<agent\> agent |
| Aider | `aider` | `.aider/agents/<agent>.md` | Start Aider with: aider --read .aider/agents/\<agent\>.md |

To use the tools as well, not only the prompts, [connect the MCP server](./MCP.md). In VS Code, [the extension](../vscode-extension/README.md) does both.

In a chat app such as ChatGPT or Claude, run `npx career-agents launcher <agent>`. It copies the prompt and opens the app.
