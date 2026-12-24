import { spawnSync } from 'child_process';

// Python 3 may be installed as `python3` (most Linux/macOS systems) or only as
// `python` (python.org installer on Windows, where `python3` is often the
// Microsoft Store alias that just prints an error). Try each name and keep the
// first one that actually runs Python 3.
const CANDIDATES = ['python3', 'python'];

let resolved;

export function resolvePython() {
  if (resolved === undefined) {
    resolved = CANDIDATES.find((command) => {
      const result = spawnSync(command, ['--version'], { encoding: 'utf8', timeout: 10_000 });
      return result.status === 0 && /^Python 3\./.test(`${result.stdout || ''}${result.stderr || ''}`.trim());
    }) || null;
  }
  return resolved;
}
