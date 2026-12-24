import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** A folder that is removed when the process ends. Also becomes the data folder of this process. */
export function useTemporaryHome() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'career-agents-test-'));
  process.env.CAREER_AGENTS_HOME = home;
  process.on('exit', () => fs.rmSync(home, { recursive: true, force: true }));
  return home;
}

export function cli(args, { env = {}, input = '' } = {}) {
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/_API_KEY$|^(GITHUB_TOKEN|GH_TOKEN)$/.test(name)));
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'cli.js'), ...args], { encoding: 'utf8', input, env: { ...clean, NO_COLOR: '1', ...env }, timeout: 60_000 });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** A fetch that answers from a table of [pattern, body or function, status]. Any other URL fails the test. */
export function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const route = routes.find(([pattern]) => (pattern instanceof RegExp ? pattern.test(String(url)) : String(url).startsWith(pattern)));
    if (!route) throw new Error(`Unexpected request: ${url}`);
    const [, answer, status = 200, headers = {}] = route;
    const body = typeof answer === 'function' ? await answer(String(url), options) : answer;
    return body instanceof Response ? body : new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
  };
  impl.calls = calls;
  return impl;
}

export const RESUME = `Asha Rao
asha@example.com | +91 98765 43210 | https://github.com/asharao | linkedin.com/in/asharao

## Summary
Backend engineer working on payments.

## Experience
Backend Engineer at Payly (Jan 2022 - Present)
- Built a refund service in Go that handles 40k requests a day
- Responsible for managing the PostgreSQL migration
Software Intern at Initech (2021 - 2022)
- Worked on dashboards in React

## Projects
Ledger | Go, Kafka
- Reduced replay time from 9 hours to 40 minutes

## Skills
Go, PostgreSQL, Docker, React

## Education
B.Tech Computer Science from VTU (2017 - 2021)
`;
