import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildSite } from '../scripts/build-site.js';

test('the page is built with every agent, and has all files that it needs', async (t) => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'career-agents-site-'));
  t.after(() => fs.rmSync(target, { recursive: true, force: true }));
  await buildSite(target);

  const registry = JSON.parse(fs.readFileSync(new URL('../agent-registry.json', import.meta.url), 'utf8')).agents;
  const { agents, areas } = JSON.parse(fs.readFileSync(path.join(target, 'agents.json'), 'utf8'));
  assert.equal(agents.length, registry.length);
  assert.equal(areas.reduce((sum, area) => sum + area.count, 0), registry.length);
  for (const { id } of agents) {
    const prompt = fs.readFileSync(path.join(target, 'agents', `${id}.md`), 'utf8');
    assert.ok(prompt.length > 1000 && !prompt.startsWith('---'), id);
  }

  const html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(target, 'app.css'), 'utf8');
  const local = [...html.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g), ...css.matchAll(/url\("?\.?\/?([^")]+\.woff2)"?\)/g)].map((match) => match[1]);
  assert.ok(local.includes('app.js') && local.includes('app.css') && local.length > 5);
  for (const file of [...local, 'preview.png']) assert.ok(fs.existsSync(path.join(target, file)), file);
  // The page promises that nothing leaves the browser. Its own rules make sure of that.
  assert.match(html, /default-src 'none'.*connect-src 'self'/);
});
