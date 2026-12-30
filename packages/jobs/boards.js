/**
 * Reads open jobs from public job boards and company career pages (ATS feeds).
 * Shared by the CLI, the MCP server and the web app. A field the source does not provide
 * is null or empty; nothing is guessed.
 *
 * Every function takes an optional `fetchImpl` so the web app can pass its guarded fetch.
 */
import { skillSet, detectSkills } from '../core/skills.js';
import { decodeEntities, stripTags } from '../core/text.js';

const USER_AGENT = 'Career-Agents (+https://github.com/karthikrshet/Career-Agents)';
const MAX_BYTES = 25 * 1024 * 1024;

export class JobSourceError extends Error {
  constructor(message, code, source) {
    super(message);
    this.name = 'JobSourceError';
    this.code = code;
    this.source = source;
  }
}

async function getJson(url, { fetchImpl = fetch, source, timeoutMs = 20_000 }) {
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    throw new JobSourceError(timedOut ? `${source} took too long to answer.` : `Could not reach ${source}.`, timedOut ? 'TIMEOUT' : 'NETWORK', source);
  }
  if (response.status === 404) throw new JobSourceError(`${source} has nothing at that address.`, 'NOT_FOUND', source);
  if (response.status === 429) throw new JobSourceError(`${source} is limiting requests. Try again in a few minutes.`, 'RATE_LIMITED', source);
  if (!response.ok) throw new JobSourceError(`${source} answered with status ${response.status}.`, 'HTTP_ERROR', source);
  if (Number(response.headers?.get?.('content-length') || 0) > MAX_BYTES) {
    throw new JobSourceError(`${source} sent too much data.`, 'TOO_LARGE', source);
  }
  try {
    return await response.json();
  } catch {
    throw new JobSourceError(`${source} sent an answer that is not valid JSON.`, 'BAD_RESPONSE', source);
  }
}

const BLOCKS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'tr', 'section']);

/** Plain text from posting HTML. The result is text; escape it again before putting it in a page. */
export function htmlToText(html) {
  let source = String(html || '');
  // Greenhouse sends its HTML escaped.
  if (/&lt;\/?[a-z]/i.test(source) && !/<\/?(?:p|div|ul|li|br|h\d)\b/i.test(source)) source = decodeEntities(source);
  const lines = stripTags(source, (name, closing) => (name === 'li' && !closing ? '\n- ' : name === 'br' || (closing && BLOCKS.has(name)) ? '\n' : ''));
  const clean = decodeEntities(lines).split('\n').map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim());
  // A list item whose text sits in its own paragraph: join the two again.
  const joined = [];
  for (const line of clean) {
    if (joined.at(-1) === '-') {
      if (line) joined[joined.length - 1] = `- ${line}`;
    } else {
      if (line.startsWith('- ') || line === '-') while (joined.at(-1) === '' && joined.at(-2)?.startsWith('- ')) joined.pop();
      joined.push(line);
    }
  }
  return joined.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const text = (value) => decodeEntities(typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim();

function isoDate(value) {
  if (value === null || value === undefined || value === '') return null;
  // Some feeds use seconds, others milliseconds.
  const date = typeof value === 'number' || /^\d{9,13}$/.test(value) ? new Date(Number(value) < 1e11 ? Number(value) * 1000 : Number(value)) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function httpUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function salaryText(min, max, currency, period) {
  const low = Number(min) || 0;
  const high = Number(max) || 0;
  if (!low && !high) return null;
  const format = (value) => value.toLocaleString('en-US');
  const range = low && high && low !== high ? `${format(low)} - ${format(high)}` : format(high || low);
  return `${currency ? `${currency} ` : ''}${range}${period ? ` per ${period}` : ''}`;
}

function job(source, fields) {
  const description = fields.description || '';
  const location = text(fields.location);
  return {
    id: `${source}:${fields.id}`,
    source,
    title: text(fields.title),
    company: text(fields.company),
    location,
    remote: typeof fields.remote === 'boolean' ? fields.remote : /\bremote\b/i.test(location) ? true : null,
    url: httpUrl(fields.url),
    postedAt: isoDate(fields.postedAt),
    updatedAt: isoDate(fields.updatedAt),
    department: text(fields.department),
    employmentType: text(fields.employmentType),
    salary: fields.salary || null,
    tags: (fields.tags || []).map(text).filter(Boolean).slice(0, 12),
    description
  };
}

const enc = encodeURIComponent;
const list = (value, source) => {
  if (!Array.isArray(value)) throw new JobSourceError(`${source} changed its format.`, 'BAD_RESPONSE', source);
  return value;
};

/** Career pages of a single company, read by its board name. */
export const COMPANY_BOARDS = {
  greenhouse: {
    name: 'Greenhouse',
    async list(board, options) {
      const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${enc(board)}/jobs?content=true`, { ...options, source: 'Greenhouse' });
      return list(data.jobs, 'Greenhouse').map((item) => job('greenhouse', {
        id: `${board}:${item.id}`, title: item.title, company: item.company_name || board, location: item.location?.name, url: item.absolute_url,
        postedAt: item.first_published, updatedAt: item.updated_at, department: item.departments?.[0]?.name, description: htmlToText(item.content)
      }));
    }
  },
  lever: {
    name: 'Lever',
    async list(board, options) {
      const data = await getJson(`https://api.lever.co/v0/postings/${enc(board)}?mode=json`, { ...options, source: 'Lever' });
      return list(data, 'Lever').map((item) => job('lever', {
        id: `${board}:${item.id}`, title: item.text, company: board, location: item.categories?.location, url: item.hostedUrl,
        remote: item.workplaceType === 'remote' ? true : item.workplaceType === 'on-site' || item.workplaceType === 'onsite' ? false : undefined,
        postedAt: item.createdAt, department: item.categories?.team || item.categories?.department, employmentType: item.categories?.commitment,
        salary: salaryText(item.salaryRange?.min, item.salaryRange?.max, item.salaryRange?.currency),
        description: [item.descriptionPlain || htmlToText(item.description), ...(item.lists || []).map((part) => `${text(part.text)}\n${htmlToText(part.content)}`), item.additionalPlain || ''].filter(Boolean).join('\n\n')
      }));
    }
  },
  ashby: {
    name: 'Ashby',
    async list(board, options) {
      const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${enc(board)}?includeCompensation=true`, { ...options, source: 'Ashby' });
      return list(data.jobs, 'Ashby').filter((item) => item.isListed !== false).map((item) => job('ashby', {
        id: `${board}:${item.id}`, title: item.title, company: board, location: item.location || item.locationName, url: item.jobUrl,
        remote: typeof item.isRemote === 'boolean' ? item.isRemote : undefined, postedAt: item.publishedAt, department: item.department || item.team,
        employmentType: item.employmentType, salary: text(item.compensation?.compensationTierSummary) || null,
        description: item.descriptionPlain || htmlToText(item.descriptionHtml)
      }));
    }
  },
  workable: {
    name: 'Workable',
    async list(board, options) {
      const data = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${enc(board)}?details=true`, { ...options, source: 'Workable' });
      return list(data.jobs, 'Workable').map((item) => job('workable', {
        id: `${board}:${item.shortcode}`, title: item.title, company: data.name || board, location: [item.city, item.state, item.country].filter(Boolean).join(', '),
        url: item.url || item.shortlink, remote: typeof item.telecommuting === 'boolean' ? item.telecommuting : undefined, postedAt: item.published_on || item.created_at,
        department: item.department, employmentType: item.employment_type, description: htmlToText(item.description)
      }));
    }
  },
  smartrecruiters: {
    name: 'SmartRecruiters',
    async list(board, options) {
      const data = await getJson(`https://api.smartrecruiters.com/v1/companies/${enc(board)}/postings?limit=100`, { ...options, source: 'SmartRecruiters' });
      return list(data.content, 'SmartRecruiters').map((item) => job('smartrecruiters', {
        id: `${board}:${item.id}`, title: item.name, company: item.company?.name || board, location: [item.location?.city, item.location?.country?.toUpperCase()].filter(Boolean).join(', '),
        url: `https://jobs.smartrecruiters.com/${enc(board)}/${enc(item.id)}`, remote: typeof item.location?.remote === 'boolean' ? item.location.remote : undefined,
        postedAt: item.releasedDate, department: item.department?.label, employmentType: item.typeOfEmployment?.label
      }));
    }
  }
};

/** Boards that list jobs from many companies. */
export const JOB_FEEDS = {
  thejobsapi: {
    name: 'The Jobs API', optIn: true,
    async list(query, options) {
      const url = 'https://api.thejobsapi.com/v1/demo/jobs?limit=100' + (query ? `&title=${enc(query)}` : '');
      const data = await getJson(url, { ...options, source: 'The Jobs API' });
      return list(data?.jobs, 'The Jobs API').map((item) => job('thejobsapi', {
        id: item.id, title: item.title, company: item.organization, url: item.url,
        location: item.locations?.map((entry) => entry.label).filter(Boolean).join(', '),
        remote: item.remote, postedAt: item.posted_at, updatedAt: item.updated_at,
        employmentType: item.employment_types?.join(', '), description: item.description_text,
        salary: salaryText(item.salary?.min, item.salary?.max, item.salary?.currency, item.salary?.period?.toLowerCase())
      }));
    }
  },
  remotive: {
    name: 'Remotive', remoteOnly: true,
    async list(query, options) {
      const data = await getJson(`https://remotive.com/api/remote-jobs?limit=100${query ? `&search=${enc(query)}` : ''}`, { ...options, source: 'Remotive' });
      return list(data.jobs, 'Remotive').map((item) => job('remotive', {
        id: item.id, title: item.title, company: item.company_name, location: item.candidate_required_location, url: item.url, remote: true,
        postedAt: item.publication_date, employmentType: String(item.job_type || '').replace(/_/g, ' '), salary: text(item.salary) || null, tags: item.tags, description: htmlToText(item.description)
      }));
    }
  },
  arbeitnow: {
    name: 'Arbeitnow',
    async list(query, options) {
      const data = await getJson('https://www.arbeitnow.com/api/job-board-api', { ...options, source: 'Arbeitnow' });
      return list(data.data, 'Arbeitnow').map((item) => job('arbeitnow', {
        id: item.slug, title: item.title, company: item.company_name, location: item.location, url: item.url, remote: Boolean(item.remote),
        postedAt: item.created_at, employmentType: item.job_types?.[0], tags: item.tags, description: htmlToText(item.description)
      }));
    }
  },
  remoteok: {
    name: 'RemoteOK', remoteOnly: true,
    async list(query, options) {
      const data = await getJson('https://remoteok.com/api', { ...options, source: 'RemoteOK' });
      return list(data, 'RemoteOK').filter((item) => item?.position).map((item) => job('remoteok', {
        id: item.id, title: item.position, company: item.company, location: item.location, url: item.url, remote: true, postedAt: item.date || item.epoch,
        salary: salaryText(item.salary_min, item.salary_max, 'USD', 'year'), tags: item.tags, description: htmlToText(item.description)
      }));
    }
  },
  himalayas: {
    name: 'Himalayas', remoteOnly: true,
    async list(query, options) {
      const url = query ? `https://himalayas.app/jobs/api/search?q=${enc(query)}` : 'https://himalayas.app/jobs/api?limit=20';
      const data = await getJson(url, { ...options, source: 'Himalayas' });
      return list(data.jobs, 'Himalayas').map((item) => job('himalayas', {
        id: item.guid || item.id || item.applicationLink, title: item.title, company: item.companyName, location: (item.locationRestrictions || []).map((place) => (typeof place === 'string' ? place : place?.name)).filter(Boolean).join(', '),
        url: item.applicationLink || item.guid, remote: true, postedAt: item.pubDate, employmentType: item.employmentType,
        salary: salaryText(item.minSalary, item.maxSalary, item.currency || item.salaryCurrency, 'year'), tags: item.categories, description: htmlToText(item.description || item.excerpt)
      }));
    }
  }
};

export const DEFAULT_FEEDS = Object.keys(JOB_FEEDS).filter((id) => !JOB_FEEDS[id].optIn);

const ALIASES = { smart: 'smartrecruiters', remote_ok: 'remoteok' };

/** Lists one company board or one job feed. Throws JobSourceError. */
export async function listJobs(source, boardOrQuery = '', options = {}) {
  const id = ALIASES[String(source).toLowerCase()] || String(source).toLowerCase();
  const board = COMPANY_BOARDS[id];
  if (board) {
    const name = String(boardOrQuery).trim();
    if (!/^[\w.-]{1,80}$/.test(name)) throw new JobSourceError(`"${name}" is not a valid ${board.name} board name.`, 'BAD_INPUT', board.name);
    return board.list(name, options);
  }
  const feed = JOB_FEEDS[id];
  if (!feed) throw new JobSourceError(`Unknown job source "${source}". Use one of: ${[...Object.keys(COMPANY_BOARDS), ...Object.keys(JOB_FEEDS)].join(', ')}.`, 'BAD_INPUT', String(source));
  return feed.list(String(boardOrQuery).trim(), options);
}

const words = (value) => String(value || '').toLowerCase().split(/[^\p{L}\p{N}+#.]+/u).filter((word) => word.length > 1 && !['the', 'and', 'for', 'in', 'at', 'jobs', 'job', 'remote'].includes(word));

function relevance(item, queryWords) {
  if (queryWords.length === 0) return 1;
  const title = ` ${item.title.toLowerCase()} `;
  const extra = `${item.tags.join(' ')} ${item.department} ${item.company}`.toLowerCase();
  const body = item.description.toLowerCase();
  let score = 0;
  let hits = 0;
  for (const word of queryWords) {
    const inTitle = title.includes(word);
    const elsewhere = extra.includes(word) || body.includes(word);
    if (inTitle || elsewhere) hits++;
    score += inTitle ? 5 : extra.includes(word) ? 2 : elsewhere ? 1 : 0;
  }
  return hits === queryWords.length ? score : 0;
}

/**
 * Searches several sources at once.
 * @param {object} params
 * @param {string} [params.query]
 * @param {string} [params.location]
 * @param {boolean} [params.remote] Only remote jobs.
 * @param {string[]} [params.feeds] Defaults to every feed.
 * @param {{ source: string, board: string }[]} [params.boards] Company boards to include.
 * @param {string} [params.resumeText] Ranks results by how many of their skills the resume shows.
 * @param {number} [params.maxAgeDays]
 * @param {number} [params.limit]
 * @param {typeof fetch} [params.fetchImpl]
 * @param {number} [params.timeoutMs]
 * @returns {Promise<{ jobs: any[], sources: { source: string, ok: boolean, count: number, error?: string }[], total: number }>}
 */
export async function searchJobs({ query = '', location = '', remote = false, feeds, boards = [], resumeText = '', maxAgeDays = 0, limit = 50, fetchImpl, timeoutMs } = {}) {
  // Boards without a search word mean "show me these companies", so the general feeds stay out.
  const feedNames = feeds ?? (query.trim() || boards.length === 0 ? DEFAULT_FEEDS : []);
  const requests = [...feedNames.map((source) => ({ source, value: query })), ...boards.map(({ source, board }) => ({ source, value: board }))];
  const results = await Promise.allSettled(requests.map(({ source, value }) => listJobs(source, value, { fetchImpl, timeoutMs })));

  const queryWords = words(query);
  const place = location.trim().toLowerCase();
  const oldest = maxAgeDays > 0 ? Date.now() - maxAgeDays * 86_400_000 : 0;
  const have = resumeText ? skillSet(resumeText) : null;
  const seen = new Set();
  const jobs = [];
  const sources = results.map((result, index) => {
    const { source, value } = requests[index];
    const label = COMPANY_BOARDS[source] ? `${source}:${value}` : source;
    if (result.status === 'rejected') return { source: label, ok: false, count: 0, error: result.reason?.message || 'Failed' };
    let count = 0;
    for (const item of result.value) {
      if (!item.title || !item.url) continue;
      if (remote && item.remote !== true) continue;
      if (place && !item.location.toLowerCase().includes(place) && !(item.remote && /worldwide|anywhere|global/i.test(item.location))) continue;
      if (oldest && item.postedAt && Date.parse(item.postedAt) < oldest) continue;
      const score = relevance(item, queryWords);
      if (score === 0) continue;
      const key = `${item.company}|${item.title}|${item.location}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      count++;
      const skills = detectSkills(`${item.title}\n${item.tags.join(', ')}\n${item.description}`).filter((skill) => skill.category !== 'people').map((skill) => skill.name);
      const matched = have ? skills.filter((skill) => have.has(skill)) : [];
      jobs.push({ ...item, skills, match: have && skills.length > 0 ? { score: Math.round((matched.length / skills.length) * 100), matched, missing: skills.filter((skill) => !have.has(skill)) } : null, relevance: score });
    }
    return { source: label, ok: true, count };
  });

  jobs.sort((a, b) =>
    (have ? (b.match?.score ?? -1) - (a.match?.score ?? -1) : 0) || b.relevance - a.relevance || (Date.parse(b.postedAt || 0) || 0) - (Date.parse(a.postedAt || 0) || 0));
  return { jobs: jobs.slice(0, limit), sources, total: jobs.length };
}

/** Recognises a posting on a supported board. Returns null for any other URL. */
export function parseJobUrl(value) {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    return null;
  }
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const host = url.hostname.toLowerCase();
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    const index = parts.indexOf('jobs');
    if (index > 0 && parts[index + 1]) return { source: 'greenhouse', board: parts[index - 1], jobId: parts[index + 1] };
    if (url.searchParams.get('for') && url.searchParams.get('token')) return { source: 'greenhouse', board: url.searchParams.get('for'), jobId: url.searchParams.get('token') };
  }
  if (/^jobs(\.eu)?\.lever\.co$/.test(host) && parts[1]) return { source: 'lever', board: parts[0], jobId: parts[1] };
  if (host === 'jobs.ashbyhq.com' && parts[1]) return { source: 'ashby', board: parts[0], jobId: parts[1] };
  if (host === 'apply.workable.com' && parts[1] === 'j' && parts[2]) return { source: 'workable', board: parts[0], jobId: parts[2] };
  if (host === 'jobs.smartrecruiters.com' && parts[1]) return { source: 'smartrecruiters', board: parts[0], jobId: parts[1].split('-')[0] };
  return null;
}

/**
 * Checks a posting against the company's own job board.
 * @returns {Promise<{ status: 'open'|'closed'|'unknown', reason: string, job: object|null, ageDays: number|null }>}
 */
export async function checkPosting(url, options = {}) {
  const target = parseJobUrl(url);
  if (!target) {
    return { status: 'unknown', reason: 'Only Greenhouse, Lever, Ashby, Workable and SmartRecruiters links can be checked.', job: null, ageDays: null };
  }
  let jobs;
  try {
    jobs = await listJobs(target.source, target.board, options);
  } catch (err) {
    return { status: 'unknown', reason: err.message, job: null, ageDays: null };
  }
  const found = jobs.find((item) => item.id === `${target.source}:${target.board}:${target.jobId}` || item.url.includes(target.jobId));
  if (!found) {
    return { status: 'closed', reason: `The posting is no longer on the company's ${COMPANY_BOARDS[target.source].name} board.`, job: null, ageDays: null };
  }
  const ageDays = found.postedAt ? Math.max(0, Math.floor((Date.now() - Date.parse(found.postedAt)) / 86_400_000)) : null;
  return { status: 'open', reason: `Listed on the company's ${COMPANY_BOARDS[target.source].name} board now.`, job: found, ageDays };
}
