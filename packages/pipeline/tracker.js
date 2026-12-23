/**
 * Career-Agents Pipeline · Native Application Tracker
 * Copyright (c) 2026 Karthik Rajesh Shet · MIT License
 */

import fs from 'fs';
import path from 'path';

export const APPLICATION_STATUSES = [
  'bookmarked',
  'applied',
  'screening',
  'interviewing',
  'offer',
  'accepted',
  'rejected',
  'withdrawn'
];

const STATUS_ALIASES = {
  saved: 'bookmarked', wishlist: 'bookmarked', submitted: 'applied', screen: 'screening', interview: 'interviewing',
  onsite: 'interviewing', offered: 'offer', hired: 'accepted', declined: 'rejected', reject: 'rejected', closed: 'withdrawn'
};

/** Returns a known status, or null. "Interview" is accepted for "interviewing". */
export function normalizeStatus(value) {
  const status = String(value || '').toLowerCase().trim();
  return APPLICATION_STATUSES.includes(status) ? status : STATUS_ALIASES[status] || null;
}

function requireStatus(value) {
  const status = normalizeStatus(value);
  if (!status) throw new Error(`"${value}" is not a status. Use one of: ${APPLICATION_STATUSES.join(', ')}.`);
  return status;
}

// A cell must stay on one line and cannot contain the column separator.
const cell = value => String(value ?? '').replace(/\|/g, '-').replace(/\s*[\r\n]+\s*/g, ' ').trim();
const same = (a, b) => String(a || '').toLowerCase().trim() === String(b || '').toLowerCase().trim();

export class ApplicationTracker {
  constructor(entries = []) {
    this.entries = entries;
  }

  static load(filePath) {
    if (!fs.existsSync(filePath)) {
      return new ApplicationTracker([]);
    }
    const content = fs.readFileSync(filePath, 'utf8');
    if (filePath.endsWith('.json')) {
      // A damaged file must not be treated as empty: the next save would erase it.
      let data;
      try {
        data = JSON.parse(content);
      } catch (err) {
        throw new Error(`The tracker file ${filePath} is not valid JSON: ${err.message}`);
      }
      if (!Array.isArray(data)) throw new Error(`The tracker file ${filePath} does not contain a list of applications.`);
      return new ApplicationTracker(data);
    }
    return ApplicationTracker.parseMarkdown(content);
  }

  static parseMarkdown(md) {
    const lines = md.split('\n');
    const entries = [];
    let inTable = false;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!inTable && line.startsWith('|') && line.includes('Company') && line.includes('Role')) {
        inTable = true;
        continue;
      }
      if (inTable && line.startsWith('|')) {
        const cells = line.split('|').slice(1, -1).map(c => c.trim());
        // Skip only the header separator row (e.g. |---|:---:|), not rows whose text contains dashes.
        if (cells.every(c => /^:?-+:?$/.test(c))) {
          continue;
        }
        if (cells.length >= 4) {
          entries.push({
            company: cells[0] || '',
            role: cells[1] || '',
            status: normalizeStatus(cells[2]) || (cells[2] || 'applied').toLowerCase(),
            appliedDate: cells[3] || '',
            fitScore: cells[4] ? (Number.isNaN(parseInt(cells[4], 10)) ? null : parseInt(cells[4], 10)) : null,
            // toMarkdown() writes '-' for an application without a link.
            link: cells[5] === '-' ? '' : (cells[5] || ''),
            notes: cells[6] || ''
          });
        }
      } else if (inTable && !line.startsWith('|') && line.length > 0) {
        inTable = false;
      }
    }

    return new ApplicationTracker(entries);
  }

  toMarkdown() {
    let out = '# Job Application Pipeline Tracker\n\n';
    out += '| Company | Role | Status | Applied Date | Fit Score | Link | Notes |\n';
    out += '|---------|------|--------|--------------|-----------|------|-------|\n';

    for (const e of this.entries) {
      const fit = typeof e.fitScore === 'number' ? `${e.fitScore}%` : '-';
      out += `| ${cell(e.company)} | ${cell(e.role)} | ${cell(e.status || 'applied').toLowerCase()} | ${cell(e.appliedDate) || new Date().toISOString().split('T')[0]} | ${fit} | ${cell(e.link) || '-'} | ${cell(e.notes)} |
`;
    }

    return out;
  }

  addEntry(entry) {
    if (!String(entry.company || '').trim() || !String(entry.role || '').trim()) {
      throw new Error('An application needs a company and a role.');
    }
    const fields = { ...entry };
    if (fields.status !== undefined) fields.status = requireStatus(fields.status);
    const existing = this.entries.find(e => same(e.company, fields.company) && same(e.role, fields.role));

    if (existing) {
      Object.assign(existing, fields);
      return existing;
    }

    const clean = {
      company: cell(entry.company),
      role: cell(entry.role),
      status: fields.status || 'applied',
      appliedDate: entry.appliedDate || new Date().toISOString().split('T')[0],
      fitScore: typeof entry.fitScore === 'number' ? entry.fitScore : null,
      link: entry.link || '',
      notes: entry.notes || ''
    };
    this.entries.push(clean);
    return clean;
  }

  /**
   * Update the status of one application. Applications are identified by company + role
   * (as in addEntry); without a role, the company must have exactly one application.
   */
  updateStatus(company, status, notes = '', role = '') {
    const nextStatus = requireStatus(status);
    const sameCompany = this.entries.filter(e => same(e.company, company));
    const target = role
      ? sameCompany.find(e => same(e.role, role))
      : (sameCompany.length === 1 ? sameCompany[0] : null);
    if (target) {
      target.status = nextStatus;
      if (notes) {
        target.notes = target.notes ? `${target.notes}; ${notes}` : notes;
      }
      return target;
    }
    return null;
  }

  getStats() {
    const total = this.entries.length;
    const active = this.entries.filter(e => !['rejected', 'withdrawn', 'accepted'].includes(e.status)).length;
    const interviewing = this.entries.filter(e => ['screening', 'interviewing', 'offer', 'accepted'].includes(e.status)).length;
    const submitted = this.entries.filter(e => e.status !== 'bookmarked').length;
    const offers = this.entries.filter(e => e.status === 'offer' || e.status === 'accepted').length;

    return {
      total,
      active,
      interviewing,
      offers,
      interviewRate: submitted > 0 ? Math.round((interviewing / submitted) * 100) : 0
    };
  }

  save(filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const content = filePath.endsWith('.json') ? JSON.stringify(this.entries, null, 2) : this.toMarkdown();
    // Write next to the file and rename, so an interrupted save cannot leave half a tracker.
    const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      fs.writeFileSync(temporary, content, 'utf8');
      fs.renameSync(temporary, filePath);
    } catch (err) {
      fs.rmSync(temporary, { force: true });
      throw err;
    }
  }
}

export default ApplicationTracker;
