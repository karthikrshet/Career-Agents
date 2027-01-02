# Settings

Nothing here is required. Without any setting, resume checks, job search, exports and the agents' prompts all work.

## AI providers

Chat, rewrites and interview feedback need one provider. Groq and Google Gemini have free plans.

On the website, add a key in Settings. It is saved in your browser. For the command line and the MCP server, set an environment variable:

| Provider | Variable |
| --- | --- |
| Groq | `GROQ_API_KEY` |
| Google Gemini | `GEMINI_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Anthropic | `ANTHROPIC_API_KEY` |
| OpenRouter | `OPENROUTER_API_KEY` |
| DeepSeek | `DEEPSEEK_API_KEY` |
| Mistral AI | `MISTRAL_API_KEY` |
| Cohere | `COHERE_API_KEY` |
| Together AI | `TOGETHER_API_KEY` |
| xAI | `XAI_API_KEY` |
| Fireworks AI | `FIREWORKS_API_KEY` |
| Perplexity | `PERPLEXITY_API_KEY` |
| AI21 Labs | `AI21_API_KEY` |
| Azure OpenAI | `AZURE_OPENAI_API_KEY` and `AZURE_OPENAI_ENDPOINT` |
| AI API (aiapi.network) | `AIAPI_NETWORK_API_KEY` |
| Ollama | none, or `OLLAMA_BASE_URL` when it is not on this computer |
| LM Studio | none, or `LMSTUDIO_BASE_URL` |

The model is the provider's current default. Choose another one with, for example, `GROQ_MODEL`. The website asks the provider which models it has, so a retired model does not break it.

## Command line and MCP server

| Variable | What it does |
| --- | --- |
| `GITHUB_TOKEN` | Raises GitHub's limit for profile checks. The tools that write to GitHub need it. |
| `CAREER_AGENTS_HOME` | The folder for your resume, applications and scores. |
| `CAREER_AGENTS_OUTPUT_DIR` | The only folder where the MCP server writes files. The default is `exports` in the folder above. |

Your data is in `.career-agents` in your home folder. In a clone of the repository it is in the repository, where git ignores it.

`features.json` in a clone turns whole groups of commands off.

## Website

See [Deployment](./DEPLOYMENT.md).
