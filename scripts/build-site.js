/** Builds the page on GitHub Pages: the resume check and the list of agents, without any server. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stripFrontmatter } from '../packages/core/install.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

export async function buildSite(target) {
  const { build } = await import('esbuild');
  fs.mkdirSync(path.join(target, 'agents'), { recursive: true });
  await build({
    entryPoints: { app: path.join(root, 'site/app.js'), style: path.join(root, 'site/app.css') },
    outdir: target,
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    minify: true,
    legalComments: 'linked',
    loader: { '.txt': 'text', '.woff2': 'file' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'warning'
  });
  fs.renameSync(path.join(target, 'style.css'), path.join(target, 'app.css'));

  const registry = JSON.parse(read('agent-registry.json')).agents;
  const divisions = JSON.parse(read('divisions.json')).divisions;
  const agents = registry.map(({ id, name, division, description, tags = [], skills = [], filename }) => {
    fs.writeFileSync(path.join(target, 'agents', `${id}.md`), `${stripFrontmatter(read(filename))}\n`);
    return { id, name, area: division, about: description, words: [name, description, ...tags, ...skills, division].join(' ').toLowerCase() };
  });
  const areas = divisions.map(({ division, name }) => ({ id: division, name, count: agents.filter((agent) => agent.area === division).length }));
  fs.writeFileSync(path.join(target, 'agents.json'), JSON.stringify({ areas, agents }));
  fs.copyFileSync(path.join(root, 'site/index.html'), path.join(target, 'index.html'));
  fs.copyFileSync(path.join(root, 'branding/logo.svg'), path.join(target, 'logo.svg'));
  if (fs.existsSync(path.join(root, 'site/preview.png'))) fs.copyFileSync(path.join(root, 'site/preview.png'), path.join(target, 'preview.png'));
  return { agents: agents.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const target = path.resolve(process.argv[2] ?? '_site');
  const { agents } = await buildSite(target);
  console.log(`Built ${target} with ${agents} agents`);
}
