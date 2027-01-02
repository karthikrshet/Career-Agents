# Development

You need Node.js 22, Python 3.11 or newer, and git.

```bash
git clone https://github.com/karthikrshet/Career-Agents.git
cd Career-Agents
npm install
npm test
```

| Part | Start | Check |
| --- | --- | --- |
| Command line, MCP server, packages | `node scripts/cli.js help` | `npm test` |
| Agents and registries | edit the Markdown and JSON files | `npm run generate && npm run validate` |
| Website, in `apps/web` | `npm install && npm run dev` | `npm run lint && npm run type-check && npm test && npm run build` |
| Browser extension, in `apps/chrome-extension` | `npm install && npm run dev`, then load `dist` in chrome://extensions | `npm run type-check && npm test` |
| VS Code extension, in `vscode-extension` | `npm install && npm run build`, then press F5 | `npm run type-check` |

Files that `npm run generate` writes must not be edited by hand. CI stops when they do not match. [AGENTS.md](../AGENTS.md) lists them.

## Browser tests

They run the built website with stand-ins for the job boards, GitHub and the AI provider. With a database they also test accounts:

```bash
cd apps/web
npm run build
npx playwright install chromium
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/test" npm run db:push
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/test" npm run test:e2e
```

## Plugins

A file in `plugins/` can add commands to the command line program. [plugins/sample-plugin.js](../plugins/sample-plugin.js) shows how. A plugin runs with your permissions, so read one before you add it.

## Release

1. Set the new version in `package.json`, `apps/web`, `apps/chrome-extension` and `vscode-extension`. A test checks that they match.
2. Describe it in [CHANGELOG.md](../CHANGELOG.md), then run `npm run generate`.
3. Push a tag such as `v19.0.0`. The release workflow tests everything, and creates a GitHub release with both extensions. Then it publishes to npm.

npm accepts the release when this repository is a trusted publisher. Set that once on npmjs.com, in the settings of the package: GitHub Actions, `karthikrshet`, `Career-Agents`, and the workflow `release.yml`. After that, no key has to be stored. To publish a version that npm did not get, start the Release workflow by hand.
