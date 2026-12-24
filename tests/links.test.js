import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('links to files in this repository on GitHub lead to files that exist', () => {
  // The change log describes old versions, so its links may be old too.
  const files = execFileSync('git', ['ls-files', '*.md', '*.ts', '*.tsx', '*.js', '*.json', '*.yml', '*.yaml', '*.py'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter((file) => file && file !== 'CHANGELOG.md' && !file.endsWith('package-lock.json') && fs.existsSync(path.join(root, file)));
  const missing = [];
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, target] of text.matchAll(/(?:karthikrshet\/Career-Agents|\$\{REPO\})\/(?:blob|tree)\/main\/([\w./-]*[\w-])/gi)) {
      if (!fs.existsSync(path.join(root, target))) missing.push(`${file}: ${target}`);
    }
  }
  assert.deepEqual(missing, []);
});
