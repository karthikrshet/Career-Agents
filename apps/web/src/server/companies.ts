/** Company interview guides, read from companies/*.json when the site is built. */
import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export interface CompanyGuide {
  id: string;
  name: string;
  interview_process: string[];
  skills: string[];
  agents: string[];
  resources: string[];
}

export async function companyGuides(): Promise<CompanyGuide[]> {
  const folder = path.join(/* turbopackIgnore: true */ process.cwd(), "..", "..", "companies");
  const files = (await readdir(folder)).filter((name) => name.endsWith(".json"));
  const guides = await Promise.all(files.map(async (name) => JSON.parse(await readFile(path.join(folder, name), "utf8")) as CompanyGuide));
  return guides.sort((a, b) => a.name.localeCompare(b.name));
}
