import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as sdk from '../scripts/sdk.js';
import { agentsList, integrationsGuide, mcpGuide, toolList } from '../scripts/generate-docs.js';

test('the library works offline', async () => {
  const agent = sdk.getAgent('rag-architect');
  assert.ok(agent.prompt.length > 1000 && !agent.prompt.startsWith('---'));
  assert.equal(sdk.getAgent('nobody'), null);
  assert.ok(sdk.searchAgents('salary').length > 0);
  assert.equal(sdk.matchResumeToJob('Python developer', 'Requirements: Python and Kubernetes').score, 50);
  await assert.rejects(new sdk.CareerAgentsSDK().getAgent('nobody'), /no agent/);
});

test('the type file names exactly what the library exports', () => {
  const types = fs.readFileSync(new URL('../scripts/sdk.d.ts', import.meta.url), 'utf8');
  const declared = [...types.matchAll(/^export (?:declare )?(?:function|const|class) (\w+)/gm)].map((match) => match[1]);
  assert.deepEqual([...new Set(declared)].sort(), Object.keys(sdk).sort());
});

test('generated documents are up to date', () => {
  for (const [file, text] of [['docs/MCP.md', mcpGuide()], ['docs/INTEGRATIONS.md', integrationsGuide()], ['docs/AGENTS.md', agentsList()]]) assert.equal(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), text, `${file}: run npm run generate`);
  assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../mcp/tools.json', import.meta.url), 'utf8')), JSON.parse(JSON.stringify(toolList())), 'run: npm run generate');
});

test('every package has the same version', () => {
  const version = (file) => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).version;
  for (const file of ['apps/web/package.json', 'apps/chrome-extension/package.json', 'vscode-extension/package.json']) assert.equal(version(file), version('package.json'), file);
});
