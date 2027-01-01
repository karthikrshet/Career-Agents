/** Job search, posting checks and the application tracker. */
import { COMPANY_BOARDS, DEFAULT_FEEDS, JOB_FEEDS, checkPosting, listJobs, parseJobUrl, searchJobs } from '../../packages/jobs/boards.js';
import { parseJobDescription } from '../../packages/core/skills.js';
import { resolveDataPath } from '../../packages/core/data-dir.js';
import { ApplicationTracker, APPLICATION_STATUSES } from '../../packages/pipeline/tracker.js';
import { PipelineAnalytics } from '../../packages/pipeline/analytics.js';
import { OutreachGenerator } from '../../packages/pipeline/outreach.js';
import { matchResumeToJob } from '../../packages/resume/analyze.js';
import { loadResume, resumeToText } from '../../packages/resume/file-parser.js';
import { READS_WEB, READ_ONLY, ToolError, WRITES_LOCAL, required, schema, text } from './shared.js';

const trackerFile = () => resolveDataPath('pipeline-tracker.md');
const loadTracker = () => ApplicationTracker.load(trackerFile());
const short = ({ description, relevance, ...job }) => ({ ...job, summary: description.slice(0, 300) });

export const jobTools = [
  {
    name: 'search_jobs',
    title: 'Search open jobs',
    description: `Search live job boards (${DEFAULT_FEEDS.map((id) => JOB_FEEDS[id].name).join(', ')}) and, if named, company career pages. Ranks by the saved resume when there is one.`,
    annotations: READS_WEB,
    inputSchema: schema({
      query: required('Keywords, for example "backend engineer go"'), location: text('City, country or region'), remote: { type: 'boolean', description: 'Only remote jobs' },
      maxAgeDays: { type: 'integer', minimum: 1, maximum: 365, description: 'Only jobs posted in the last n days' },
      companies: { type: 'array', maxItems: 10, items: { type: 'string' }, description: `Company boards as "source:board", for example "greenhouse:stripe". Sources: ${Object.keys(COMPANY_BOARDS).join(', ')}` },
      limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Default 10' }
    }, ['query']),
    run: async ({ query, location, remote, maxAgeDays, companies = [], limit = 10 }) => {
      const boards = companies.map((item) => {
        const [source, board] = item.split(':');
        if (!COMPANY_BOARDS[source] || !board) throw new ToolError(`"${item}" is not a company board. Write it like "greenhouse:stripe".`);
        return { source, board };
      });
      const resume = await loadResume();
      const result = await searchJobs({ query, location, remote, maxAgeDays, boards, limit, resumeText: resume ? resumeToText(resume) : '' });
      if (result.sources.every((source) => !source.ok)) throw new ToolError(`No job source could be reached. ${result.sources[0].error}`);
      return { query, total: result.total, jobs: result.jobs.map(short), sources: result.sources };
    }
  },
  {
    name: 'career_pipeline_scan',
    title: 'List a company\'s open roles',
    description: 'Every open role on a company career page hosted by Greenhouse, Lever, Ashby, Workable or SmartRecruiters.',
    annotations: READS_WEB,
    inputSchema: schema({ boardToken: required('Board name from the career page address, for example "stripe"'), provider: { type: 'string', enum: Object.keys(COMPANY_BOARDS), description: 'Default greenhouse' }, limit: { type: 'integer', minimum: 1, maximum: 200 } }, ['boardToken']),
    run: async ({ boardToken, provider = 'greenhouse', limit = 50 }) => {
      const jobs = await listJobs(provider, boardToken);
      return { provider: COMPANY_BOARDS[provider].name, board: boardToken, count: jobs.length, jobs: jobs.slice(0, limit).map(short) };
    }
  },
  {
    name: 'analyze_job_posting',
    title: 'Check and read a job posting',
    description: 'Check whether a Greenhouse, Lever, Ashby, Workable or SmartRecruiters posting is still open, read its requirements, and compare it with the saved resume.',
    aliases: ['check_job_posting'],
    annotations: READS_WEB,
    inputSchema: schema({ url: required('Link to the posting') }, ['url']),
    run: async ({ url }) => {
      if (!parseJobUrl(url)) throw new ToolError('Only Greenhouse, Lever, Ashby, Workable and SmartRecruiters links can be read. For others, paste the description into job_match.');
      const posting = await checkPosting(url);
      if (!posting.job) return { status: posting.status, reason: posting.reason };
      const requirements = parseJobDescription(posting.job.description);
      const resume = await loadResume();
      const match = resume && posting.job.description ? matchResumeToJob(resume, posting.job.description) : null;
      return {
        status: posting.status, reason: posting.reason, age_days: posting.ageDays, title: posting.job.title, company: posting.job.company, location: posting.job.location, salary: posting.job.salary,
        required_skills: requirements.required, preferred_skills: requirements.preferred, min_years: requirements.minYears, qualifications: requirements.qualifications,
        ...(match ? { match_score: match.score, matched_skills: match.matched, missing_skills: match.missing } : { note: 'Save a resume with save_resume to see how it matches.' }),
        description: posting.job.description.slice(0, 8000)
      };
    }
  },
  {
    name: 'career_pipeline_track',
    title: 'Track applications',
    description: 'List applications, add one, or change its status. Stored in a Markdown file on this computer.',
    annotations: WRITES_LOCAL,
    inputSchema: schema({
      action: { type: 'string', enum: ['list', 'add', 'status', 'update'], description: 'What to do' }, company: text('Company'), role: text('Job title. Needed when a company has several applications.'),
      status: { type: 'string', description: `One of: ${APPLICATION_STATUSES.join(', ')}` }, link: text('Link to the posting'), notes: text('Notes'), fitScore: { type: 'number', minimum: 0, maximum: 100 }
    }, ['action']),
    run: ({ action, company = '', role = '', status, link, notes, fitScore }) => {
      const tracker = loadTracker();
      if (action === 'list') return { count: tracker.entries.length, entries: tracker.entries, stats: tracker.getStats() };
      if (!company) throw new ToolError('company is required.');
      if (action === 'add') {
        if (!role) throw new ToolError('role is required.');
        const same = (a, b) => a.toLowerCase().trim() === b.toLowerCase().trim();
        const existing = tracker.entries.find((entry) => same(entry.company, company) && same(entry.role, role));
        // Only what was given changes on an application that already exists.
        const given = Object.fromEntries(Object.entries({ status, link, notes, fitScore }).filter(([, value]) => value !== undefined));
        const entry = tracker.addEntry({ company: existing?.company || company, role: existing?.role || role, ...given });
        tracker.save(trackerFile());
        return { success: true, created: !existing, entry };
      }
      if (!status) throw new ToolError('status is required.');
      const entry = tracker.updateStatus(company, status, notes || '', role);
      if (!entry) {
        const roles = tracker.entries.filter((item) => item.company.toLowerCase().trim() === company.toLowerCase().trim()).map((item) => item.role);
        throw new ToolError(roles.length > 1 ? `There are several applications for ${company}. Pass role as one of: ${roles.join(', ')}.` : `There is no application for ${company}${role ? ` with the role ${role}` : ''}.`);
      }
      tracker.save(trackerFile());
      return { success: true, entry };
    }
  },
  {
    name: 'career_pipeline_stats',
    title: 'Application statistics',
    description: 'Counts per stage, interview rate, and applications that have waited a week or more for an answer.',
    aliases: ['career_dashboard', 'career_report'],
    annotations: READ_ONLY,
    inputSchema: schema({}),
    run: async () => {
      const { loadProfile } = await import('../../packages/dashboard/profile-manager.js');
      const { entries } = loadTracker();
      const { resume_score, github_score, linkedin_score, interview_score } = loadProfile();
      return { ...PipelineAnalytics.analyzePipeline(entries), follow_ups_due: PipelineAnalytics.followUpsDue(entries), last_checks: { resume_score, github_score, linkedin_score, interview_score } };
    }
  },
  {
    name: 'generate_followup',
    title: 'Draft a follow-up email',
    description: 'A short follow-up for an application. Uses the tracker and the saved resume when they have the facts.',
    annotations: READ_ONLY,
    inputSchema: schema({ company: required('Company'), role: text('Job title') }, ['company']),
    run: async ({ company, role }) => {
      const entry = loadTracker().entries.find((item) => item.company.toLowerCase() === company.toLowerCase() && (!role || item.role.toLowerCase() === role.toLowerCase()));
      return { message: OutreachGenerator.generateFollowUpEmail({ company: entry?.company || company, role: role || entry?.role, appliedDate: entry?.appliedDate, resume: await loadResume() }), tracked: Boolean(entry), note: 'Fill every [placeholder] before sending.' };
    }
  }
];
