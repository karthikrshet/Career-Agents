import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RESUME, cli, root, useTemporaryHome } from './helpers.js';

const home = useTemporaryHome();
const env = { CAREER_AGENTS_HOME: home };
const resume = path.join(home, 'my resume.md');
const features = path.join(root, 'features.json');
const original = fs.readFileSync(features, 'utf8');
before(() => fs.writeFileSync(resume, RESUME));
after(() => fs.writeFileSync(features, original));

const ok = (...args) => {
  const result = cli(args, { env });
  assert.equal(result.status, 0, `${args.join(' ')}\n${result.stdout}${result.stderr}`);
  return result.stdout;
};
const bad = (...args) => {
  const result = cli(args, { env });
  assert.equal(result.status, 1, `${args.join(' ')} should exit with 1`);
  return result.stdout + result.stderr;
};

test('prints its version and help', () => {
  assert.equal(ok('--version').trim(), JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version);
  assert.ok(ok('help').includes('pipeline tracker'));
});

test('respects feature flags', () => {
  fs.writeFileSync(features, JSON.stringify({ ...JSON.parse(original), githubAnalyzer: false, linkedinAnalyzer: false }));
  assert.ok(!ok('help').includes('Profile & Fit Analyzers'));
  assert.ok(bad('github', 'octocat').includes('Feature Disabled'));
  fs.writeFileSync(features, original);
});

test('unknown commands and names fail with a hint', () => {
  assert.match(bad('nope'), /Unknown command/);
  assert.match(bad('constructor'), /Unknown command/);
  assert.match(bad('show', 'ats-reviewer'), /Did you mean/);
  assert.match(bad('pipeline', 'nope'), /Unknown pipeline command/);
  assert.match(bad('resume', 'score'), /Usage/);
  assert.match(bad('resume', 'score', 'missing.pdf'), /File not found/);
});

test('without an AI key an agent says so instead of pretending', () => {
  const output = bad('run', 'ats-resume-reviewer', 'hello');
  assert.match(output, /No AI provider is set up/);
  assert.ok(!/simulated/i.test(output));
});

test('saves a resume and uses it in later commands', () => {
  assert.ok(ok('resume', 'save', resume).includes('Asha Rao'));
  assert.ok(ok('review', resume).includes('Resume score'));
  assert.match(ok('pipeline', 'match', 'Requirements: Go, Kubernetes', 'Acme'), /Skill match: 50%/);
  assert.ok(ok('pipeline', 'cover', 'Acme', 'Engineer').includes('Asha Rao'));
  const html = ok('pipeline', 'cv').match(/written to\S* (.*\.html)/)[1];
  assert.ok(html.startsWith(home) && fs.readFileSync(html, 'utf8').includes('Payly'));
  assert.ok(fs.readFileSync(ok('pipeline', 'cv', '--latex').match(/written to\S* (.*\.tex)/)[1], 'utf8').includes('\\begin{document}'));
});

test('adds agents to coding tools without overwriting changes', () => {
  const project = path.join(home, 'project');
  fs.mkdirSync(project);
  const run = (...args) => cli(['use', 'ats-resume-reviewer', ...args], { env });
  const cwd = process.cwd();
  process.chdir(project);
  try {
    assert.equal(run('claude-code').status, 0);
    const file = path.join(project, '.claude', 'agents', 'ats-resume-reviewer.md');
    assert.match(fs.readFileSync(file, 'utf8'), /^---\nname: "ats-resume-reviewer"\ndescription: "/);
    fs.appendFileSync(file, 'mine');
    assert.match(run('claude-code').stderr, /--force/);
    assert.equal(run('claude-code', '--force').status, 0);
    for (const tool of ['cursor', 'copilot', 'gemini-cli', 'windsurf', 'codex', 'opencode', 'qwen', 'aider']) assert.equal(run(tool, '--dry-run').status, 0, tool);
  } finally {
    process.chdir(cwd);
  }
});

test('keeps an existing application when it is added again', () => {
  ok('pipeline', 'add', 'Stripe', 'Backend Engineer', 'https://stripe.com/1', '--status', 'offer');
  ok('pipeline', 'add', 'stripe', 'backend engineer');
  assert.match(ok('pipeline', 'tracker'), /\| Stripe \| Backend Engineer \| offer \|.*stripe\.com\/1/);
  assert.match(bad('pipeline', 'status', 'Stripe', 'maybe'), /not a status/);
  assert.match(ok('pipeline', 'status', 'Stripe', 'accepted'), /now accepted/);
});

test('creates starter projects whose tests pass', async () => {
  const { PROJECT_TYPES } = await import('../packages/core/project-generator.js');
  const { spawnSync } = await import('node:child_process');
  for (const type of PROJECT_TYPES) {
    const folder = path.join(home, `starter-${type}`);
    ok('project', type, folder);
    const { NODE_TEST_CONTEXT, ...clean } = process.env;
    const result = spawnSync(process.execPath, ['--test'], { cwd: folder, encoding: 'utf8', env: clean });
    assert.equal(result.status, 0, `${type}\n${result.stdout}`);
    assert.match(bad('project', type, folder), /not empty/);
  }
});

test('exports packs in each format', () => {
  for (const format of ['markdown', 'json', 'yaml', 'txt']) assert.ok(ok('export', 'company', 'google', format).includes('Exported'));
  const pack = JSON.parse(fs.readFileSync(path.join(home, 'exports', 'packs', 'company_google.json'), 'utf8'));
  assert.ok(pack.agents.length > 1 && pack.agents[0].prompt.length > 500);
});

test('checks its own installation', () => assert.ok(ok('doctor').includes('167 agent files')));
