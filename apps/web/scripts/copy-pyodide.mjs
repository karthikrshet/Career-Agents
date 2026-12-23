// Copies the Python runtime from node_modules, so the site serves it itself.
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const from = path.dirname(createRequire(import.meta.url).resolve("pyodide/package.json"));
const to = path.join(import.meta.dirname, "..", "public", "pyodide");
await mkdir(to, { recursive: true });
for (const file of ["pyodide.js", "pyodide.asm.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) {
  await copyFile(path.join(from, file), path.join(to, file)).catch((err) => {
    // The glue file changed its extension between versions.
    if (!file.startsWith("pyodide.asm.") || file.endsWith(".wasm") || err.code !== "ENOENT") throw err;
  });
}
