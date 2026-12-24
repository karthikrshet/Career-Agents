/** Career-Agents Pipeline · company profiles from companies/*.json. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const companiesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../companies');
const clean = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function listCompanies() {
  return fs.readdirSync(companiesDir).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort();
}

/** Finds a company by id or name. Only files listed in companies/ can be read. */
export function readCompany(company) {
  const wanted = clean(company);
  if (!wanted) return null;
  const id = listCompanies().find((name) => clean(name) === wanted);
  return id ? JSON.parse(fs.readFileSync(path.join(companiesDir, `${id}.json`), 'utf8')) : null;
}

export class CompanyIntel {
  static getProfile(company) {
    const data = readCompany(company);
    return {
      found: Boolean(data),
      slug: data?.id || clean(company),
      name: data?.name || String(company || ''),
      requiredSkills: data?.skills || [],
      interviewStages: data?.interview_process || [],
      agents: data?.agents || [],
      resources: data?.resources || [],
      workflow: data?.preparation_workflow || ''
    };
  }
}

export default CompanyIntel;
