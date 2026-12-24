/** Clipboard and browser access on macOS, Windows and Linux. */
import { spawn, spawnSync } from 'child_process';

const CLIPBOARDS = {
  darwin: [['pbcopy', []]],
  win32: [['clip', []]],
  default: [['wl-copy', []], ['xclip', ['-selection', 'clipboard']], ['xsel', ['--clipboard', '--input']], ['clip.exe', []]]
};

/** Copies text. Returns false when no clipboard tool works. */
export function copyToClipboard(text) {
  return (CLIPBOARDS[process.platform] || CLIPBOARDS.default).some(([command, args]) => {
    const result = spawnSync(command, args, { input: text, stdio: ['pipe', 'ignore', 'ignore'], timeout: 5000 });
    return !result.error && result.status === 0;
  });
}

/** Opens an https link in the default browser. Resolves to false when that is not possible. */
export function openInBrowser(link) {
  const url = new URL(link);
  if (url.protocol !== 'https:') return Promise.resolve(false);
  const [command, args] = process.platform === 'darwin' ? ['open', [url.href]] : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url.href]] : ['xdg-open', [url.href]];
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'ignore', detached: true });
    child.on('error', () => resolve(false));
    child.on('spawn', () => {
      child.unref();
      resolve(true);
    });
  });
}
