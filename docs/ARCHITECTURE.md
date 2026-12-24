# Architecture

One set of plain JavaScript packages does the work. The website, the command line program, the MCP server and the browser extension all call the same functions, so a resume gets the same score everywhere.

```mermaid
graph TD
  A[Agents: Markdown files] --> R[Registries: JSON]
  R --> P[packages/*]
  P --> C[scripts/cli.js]
  P --> M[mcp/server.js]
  P --> W[apps/web]
  P --> E[apps/chrome-extension]
  P --> V[vscode-extension]
```

## Folders

| Folder | What is in it |
| --- | --- |
| `career`, `resume`, `interview`, and other divisions | The agents. One Markdown file each. |
| `*-registry.json`, `divisions.json`, `companies.json`, `career-paths.json` | What exists. Written by hand. |
| `career-agents.json`, `search-index.json`, `llms.txt` and the `*-map.json` files | Made from the above by `scripts/generate-data.py`. |
| `packages/core` | Registry, search, skills lexicon, calling an agent, installing it in a project. |
| `packages/resume` | Reading, scoring and matching resumes. |
| `packages/jobs` | Job boards and company career pages. |
| `packages/pipeline` | The application tracker and drafts of the command line program. |
| `packages/ai-core`, `packages/ai-router` | AI providers: request formats, fallback, streaming. |
| `packages/security` | Safe outgoing requests, rate limits, escaping, log cleaning. |
| `packages/documents` | PDF, DOCX and XLSX, reading and writing. |
| `mcp` | The MCP server: protocol, input checks and tools. |
| `apps/web` | The website. Next.js, with PostgreSQL only for accounts. |

## Rules the code follows

- **Pure where possible.** Scoring, matching and parsing take text and return data. They run in a browser, on a server and in a test without changes.
- **Nothing is made up.** A check returns what it found in the input or at a live source. A missing fact is empty, `null` or a `[placeholder]`. A failed request is an error, never a sample answer.
- **AI is optional.** Every feature that uses AI says so, and the rest works without it.
- **Text from outside is data.** Resumes, job postings and pages are marked as untrusted in AI prompts, and escaped in HTML, LaTeX, CSV and Markdown.

## Website

- Data lives in the visitor's browser (`src/lib/store.ts`). With an account, applications are also kept in PostgreSQL, and the newer change wins.
- Every API route goes through `route()` in `src/server/route.ts`: rate limit, origin check, sign-in, input schema, and errors without internals.
- `secureFetch()` in `packages/security` checks each address and each redirect against private networks before it connects.
- AI keys from the browser are used for one request. They are not stored or logged.
- JavaScript, TypeScript and Python in coding practice run in a Web Worker in the visitor's browser. Other languages need a Judge0 or Piston server.
