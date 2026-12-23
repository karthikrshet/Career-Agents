import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { context } from "esbuild";

const root = import.meta.dirname;
const watch = process.argv.includes("--watch");
const { version } = JSON.parse(await readFile(`${root}/package.json`, "utf8"));

await rm(`${root}/dist`, { recursive: true, force: true });
await cp(`${root}/static`, `${root}/dist`, { recursive: true });
const manifest = JSON.parse(await readFile(`${root}/static/manifest.json`, "utf8"));
await writeFile(`${root}/dist/manifest.json`, `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);

const build = await context({
  entryPoints: { background: `${root}/src/background.ts`, panel: `${root}/src/panel.tsx`, options: `${root}/src/options.tsx` },
  outdir: `${root}/dist`,
  bundle: true,
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  target: "chrome116",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": watch ? '"development"' : '"production"' },
  logLevel: "info",
});
if (watch) await build.watch();
else {
  await build.rebuild();
  await build.dispose();
  console.log(`Built version ${version} in dist. Open chrome://extensions, turn on Developer mode, and load that folder.`);
}
