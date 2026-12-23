// Puts the agents and their prompts into the extension, so it works without a network.
const { copyFileSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { build } = require('esbuild');

(async () => {
  const { listAgents, agentPrompt } = await import('../packages/core/registry.js');
  const { stripFrontmatter } = await import('../packages/core/install.js');
  const dist = path.join(__dirname, 'dist');
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist);
  const agents = listAgents().map((agent) => ({ id: agent.id, name: agent.name, division: agent.division, description: agent.description, prompt: stripFrontmatter(agentPrompt(agent)) }));
  writeFileSync(path.join(dist, 'agents.json'), JSON.stringify(agents));
  copyFileSync(path.join(__dirname, '../LICENSE'), path.join(__dirname, 'LICENSE'));
  await build({ entryPoints: [path.join(__dirname, 'src/extension.ts')], outfile: path.join(dist, 'extension.js'), bundle: true, minify: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'] });
  console.log(`Built with ${agents.length} agents`);
})();
