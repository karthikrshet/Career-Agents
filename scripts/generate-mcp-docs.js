// Writes mcp/tools.json, which the website and docs use to list the MCP tools.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS } from '../mcp/server.js';

export const toolList = () => TOOLS.map(({ name, title, description, annotations }) => ({ name, title, description, readOnly: annotations.readOnlyHint }));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(new URL('../mcp/tools.json', import.meta.url), `${JSON.stringify(toolList(), null, 2)}\n`);
  console.log(`Wrote ${toolList().length} tools to mcp/tools.json`);
}
