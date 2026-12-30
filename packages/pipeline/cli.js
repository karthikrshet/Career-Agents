/** Career-Agents Pipeline · command line. */
import fs from 'fs';
import path from 'path';
import { ApplicationTracker, APPLICATION_STATUSES } from './tracker.js';
import { ATSScanner } from './scanner.js';
import { COMPANY_BOARDS, DEFAULT_FEEDS, JOB_FEEDS } from '../jobs/boards.js';
import { JDMatcher } from './jd-matcher.js';
import { CVBuilder } from './cv-builder.js';
import { CoverLetterBuilder } from './cover-letter.js';
import { InterviewCoach } from './interview-prep.js';
import { OutreachGenerator } from './outreach.js';
import { PipelineAnalytics } from './analytics.js';
import { CompanyIntel, listCompanies } from './company-intel.js';
import { resolveDataPath } from '../core/data-dir.js';
import { loadResume, resumeToText } from '../resume/file-parser.js';
import { c, exportsPath, fail, parseArgs, slug, writeOutput } from '../core/output.js';

const title = (text) => console.log(`\n${c.bold}${c.cyan}${text}${c.reset}\n`);
const usage = (text) => fail(`Usage: career-agents pipeline ${text}`);
const trackerFile = () => resolveDataPath('pipeline-tracker.md');

function readTextArg(value) {
  if (!value) return '';
  // A pasted description can be longer than a legal path.
  if (value.length >= 1024) return value;
  try {
    return fs.readFileSync(value, 'utf8');
  } catch {
    return value;
  }
}

/** The resume named with --resume, or the one saved with `career-agents resume save`. */
async function resumeFrom(options, { required = false } = {}) {
  const resume = await loadResume(options.resume);
  if (!resume && required) fail('No resume found. Pass --resume <file>, or save one with: career-agents resume save <file>');
  return resume;
}

function printJobs(jobs, limit = 10) {
  jobs.slice(0, limit).forEach((job, index) => {
    const facts = [job.company, job.location || (job.remote ? 'Remote' : ''), job.salary, job.postedAt?.slice(0, 10)].filter(Boolean).join(' · ');
    const match = job.match ? ` ${c.green}${job.match.score}% match${c.reset}` : '';
    console.log(`  ${index + 1}. ${c.bold}${job.title}${c.reset}${match}\n     ${facts}\n     ${c.gray}${job.url}${c.reset}`);
  });
  if (jobs.length > limit) console.log(`  ${c.gray}and ${jobs.length - limit} more (use --limit)${c.reset}`);
}

const COMMANDS = {
  tracker() {
    const tracker = ApplicationTracker.load(trackerFile());
    title('Applications');
    if (tracker.entries.length === 0) {
      console.log('Nothing tracked yet. Add one with: career-agents pipeline add <company> <role> [url]\n');
      return;
    }
    console.log(tracker.toMarkdown());
    const stats = tracker.getStats();
    console.log(`${stats.total} total · ${stats.active} active · ${stats.interviewRate}% reached an interview\n`);
  },

  add(args) {
    const { options, positional: [company, role, link] } = parseArgs(args);
    if (!company || !role) return usage('add <company> <role> [url] [--status <status>] [--notes <text>]');
    const tracker = ApplicationTracker.load(trackerFile());
    const same = (a, b) => a.toLowerCase().trim() === b.toLowerCase().trim();
    // An application that is already saved keeps its status, date and spelling.
    const existing = tracker.entries.find((entry) => same(entry.company, company) && same(entry.role, role));
    const fields = existing ? { company: existing.company, role: existing.role } : { company, role };
    if (link) fields.link = link;
    if (options.status) fields.status = options.status;
    if (options.notes) fields.notes = options.notes;
    const entry = tracker.addEntry(fields);
    tracker.save(trackerFile());
    console.log(`\n${c.green}${existing ? 'Updated' : 'Added'}:${c.reset} ${entry.company} - ${entry.role} (${entry.status})\nSaved to ${trackerFile()}\n`);
  },

  status(args) {
    const { options, positional: [company, status, ...notes] } = parseArgs(args);
    if (!company || !status) return usage(`status <company> <${APPLICATION_STATUSES.join('|')}> [notes] [--role <role>]`);
    const tracker = ApplicationTracker.load(trackerFile());
    const updated = tracker.updateStatus(company, status, notes.join(' '), options.role || '');
    if (!updated) {
      const roles = tracker.entries.filter((entry) => entry.company.toLowerCase().trim() === company.toLowerCase().trim()).map((entry) => entry.role);
      process.exitCode = 1;
      console.log(!options.role && roles.length > 1
        ? `\n${c.yellow}Several applications for '${company}' (${roles.join(', ')}). Pick one with --role "<role>".${c.reset}\n`
        : `\n${c.yellow}No application for '${company}'${options.role ? ` with role '${options.role}'` : ''}.${c.reset}\n`);
      return;
    }
    tracker.save(trackerFile());
    console.log(`\n${c.green}Updated:${c.reset} ${updated.company} (${updated.role}) is now ${updated.status}\n`);
  },

  due(args) {
    const { options } = parseArgs(args);
    const days = Number(options.days) || 7;
    const due = PipelineAnalytics.followUpsDue(ApplicationTracker.load(trackerFile()).entries, { days });
    title(`Waiting ${days} days or more`);
    if (due.length === 0) console.log('Nobody to follow up with.');
    due.forEach((entry) => console.log(`  ${String(entry.daysWaiting).padStart(3)} days  ${c.bold}${entry.company}${c.reset}, ${entry.role} (${entry.status})`));
    if (due.length) console.log(`\nDraft a message with: career-agents pipeline followup "${due[0].company}" "${due[0].role}"`);
    console.log();
  },

  async followup(args) {
    const { options, positional: [company, role] } = parseArgs(args);
    if (!company) return usage('followup <company> [role] [--resume <file>]');
    const entry = ApplicationTracker.load(trackerFile()).entries.find((item) => item.company.toLowerCase() === company.toLowerCase() && (!role || item.role.toLowerCase() === role.toLowerCase()));
    title('Follow-up email');
    console.log(OutreachGenerator.generateFollowUpEmail({ company, role: role || entry?.role, appliedDate: entry?.appliedDate, resume: await resumeFrom(options) }));
  },

  async scan(args) {
    const { options, positional: [board, source = 'greenhouse'] } = parseArgs(args);
    const names = Object.keys(COMPANY_BOARDS).join('|');
    if (!board) return usage(`scan <company-board> [${names}]\nExample: career-agents pipeline scan stripe greenhouse`);
    const result = JOB_FEEDS[board] ? await ATSScanner.scan(options.query || '', board) : await ATSScanner.scan(board, source);
    if (!result.success) return fail(result.error);
    title(`${result.count} open roles on ${result.provider}`);
    printJobs(result.jobs, Number(options.limit) || 10);
    console.log();
  },

  async search(args) {
    const { options, positional } = parseArgs(args, { flags: ['remote'] });
    const query = positional.join(' ');
    if (!query) return usage('search <keywords> [--location <place>] [--remote] [--days <n>] [--board greenhouse:stripe,lever:netflix] [--resume <file>] [--limit <n>]');
    const boards = String(options.board || '').split(',').filter(Boolean).map((item) => {
      const [source, board] = item.split(':');
      return { source, board };
    });
    const resume = await resumeFrom(options);
    console.log(`Searching ${[...DEFAULT_FEEDS.map((id) => JOB_FEEDS[id].name), ...boards.map((item) => item.board)].join(', ')}...`);
    const result = await ATSScanner.search({
      query, location: options.location || '', remote: Boolean(options.remote), maxAgeDays: Number(options.days) || 0, boards,
      resumeText: resume ? resumeToText(resume) : '', limit: 200
    });
    result.sources.filter((source) => !source.ok).forEach((source) => console.log(`${c.yellow}${source.source}: ${source.error}${c.reset}`));
    if (result.sources.every((source) => !source.ok)) return fail('No job source could be reached.');
    title(`${result.total} matching jobs`);
    printJobs(result.jobs, Number(options.limit) || 10);
    console.log();
  },

  async check(args) {
    const [url] = args;
    if (!url) return usage('check <job-url>');
    const result = await ATSScanner.check(url);
    const color = { open: c.green, closed: c.red, unknown: c.yellow }[result.status];
    console.log(`\n${color}${result.status.toUpperCase()}${c.reset}  ${result.reason}`);
    if (result.job) console.log(`${result.job.title}, ${result.job.company}${result.job.location ? `, ${result.job.location}` : ''}`);
    if (result.ageDays !== null) console.log(`First posted ${result.ageDays} days ago.`);
    console.log();
  },

  async match(args) {
    const { options, positional: [description, company = '', role = ''] } = parseArgs(args);
    if (!description && !options.url) return usage('match <job-description-file-or-text> [company] [role] [--resume <file>] [--url <posting>]');
    const posting = options.url ? await ATSScanner.check(options.url) : null;
    const text = readTextArg(description) || posting?.job?.description || '';
    if (!text.trim()) return fail(posting ? `Could not read the posting: ${posting.reason}` : 'The job description is empty.');
    const report = JDMatcher.generateReport(await resumeFrom(options), text, company || posting?.job?.company || '', role || posting?.job?.title || '', posting);
    console.log(`\n${report}`);
    if (options.out) console.log(`Saved to ${writeOutput(path.resolve(options.out), report)}\n`);
  },

  async cv(args) {
    const { options, positional: [file, formatArg] } = parseArgs(args, { flags: ['html', 'latex'] });
    const format = options.latex || /^(latex|tex)$/i.test(formatArg || '') ? 'tex' : 'html';
    const resume = await resumeFrom({ resume: file || options.resume }, { required: true });
    if (!resume) return;
    const content = format === 'tex' ? CVBuilder.generateLaTeX(resume) : CVBuilder.generateHTML(resume);
    const out = options.out ? path.resolve(options.out) : exportsPath('resumes', `${slug(resume.header?.name, 'resume')}.${format}`);
    console.log(`\n${c.green}Resume written to${c.reset} ${writeOutput(out, content)}`);
    console.log(format === 'html' ? 'Open it in a browser and print to PDF.\n' : 'Compile it with pdflatex or Overleaf.\n');
  },

  async cover(args) {
    const { options, positional: [companyName, jobTitle] } = parseArgs(args);
    if (!companyName) return usage('cover <company> [role] [--jd <file>] [--resume <file>]');
    const letter = CoverLetterBuilder.generateCoverLetter({ candidate: (await resumeFrom(options)) || {}, companyName, jobTitle, jobDescription: readTextArg(options.jd) });
    title('Cover letter draft');
    console.log(`${letter}\n\n${c.gray}Fill every [placeholder] before you send it.${c.reset}\n`);
  },

  interview(args) {
    const { options, positional: [company = '', role = ''] } = parseArgs(args);
    const track = company ? CompanyIntel.getProfile(company) : null;
    const skills = options.jd ? JDMatcher.extractRequirements(readTextArg(options.jd)).skills : track?.requiredSkills || [];
    title(`Interview preparation${company ? `: ${track?.name || company}` : ''}`);
    if (track?.found) {
      console.log(`${c.bold}Usual stages${c.reset}`);
      track.interviewStages.forEach((stage, index) => console.log(`  ${index + 1}. ${stage}`));
    } else if (company) {
      console.log(`No interview guide for ${company} yet. Guides exist for: ${listCompanies().join(', ')}`);
    }
    console.log(`\n${c.bold}Questions to practise${c.reset}`);
    InterviewCoach.generateSTARBank(skills, role).questions.forEach((item, index) => console.log(`\n  ${index + 1}. [${item.category}] ${item.question}\n     ${c.gray}Cover: ${item.listenFor}${c.reset}`));
    console.log();
  },

  async outreach(args) {
    const { options, positional: [recipientName, company, role] } = parseArgs(args);
    if (!recipientName || !company) return usage('outreach <recipient-name> <company> [role] [--resume <file>]');
    const note = OutreachGenerator.generateLinkedInNote({ recipientName, company, role, resume: await resumeFrom(options) });
    title('LinkedIn note');
    console.log(`${note}\n\n${note.length} of 300 characters\n`);
  },

  stats() {
    const stats = PipelineAnalytics.analyzePipeline(ApplicationTracker.load(trackerFile()).entries);
    title('Application statistics');
    console.log(`  Tracked              ${stats.totalApplications}`);
    console.log(`  Active               ${stats.activePipeline}`);
    console.log(`  Reached an interview ${stats.interviewConversionRate}% of ${stats.submitted} submitted\n`);
    for (const [stage, count] of Object.entries(stats.stageBreakdown)) console.log(`  ${stage.padEnd(14)} ${count}`);
    console.log();
  },

  async upskill(args) {
    const { options, positional } = parseArgs(args);
    let skills = positional;
    if (options.jd) {
      const resume = await resumeFrom(options, { required: true });
      if (!resume) return;
      const match = JDMatcher.evaluateMatch(resume, readTextArg(options.jd));
      skills = [...match.requiredGaps, ...match.gaps.filter((skill) => !match.requiredGaps.includes(skill))];
      if (skills.length === 0) return console.log('\nYour resume already shows every skill the posting names.\n');
    }
    if (skills.length === 0) return usage('upskill <skill> [more skills] | upskill --jd <file> [--resume <file>]');
    const [first, second = first] = skills;
    title(`30-day plan: ${skills.slice(0, 4).join(', ')}`);
    [
      [`Days 1 to 7`, `Work through the official ${first} getting-started guide and rebuild one example without looking.`],
      [`Days 8 to 18`, `Build one small project that needs ${first}${second !== first ? ` and ${second}` : ''}. Write down each decision and why you made it.`],
      [`Days 19 to 25`, 'Add tests, measure one thing (speed, cost or errors), improve it and record both numbers.'],
      [`Days 26 to 30`, 'Publish the project, add one resume bullet with the measured result, and practise explaining it in two minutes.']
    ].forEach(([when, what]) => console.log(`  ${c.bold}${when}${c.reset}  ${what}`));
    if (skills.length > 2) console.log(`\n  Next month: ${skills.slice(2, 6).join(', ')}`);
    console.log();
  },

  deep(args) {
    const company = args.join(' ');
    if (!company) return usage(`deep <company>\nCompanies: ${listCompanies().join(', ')}`);
    const profile = CompanyIntel.getProfile(company);
    if (!profile.found) return fail(`No profile for ${company}. Available: ${listCompanies().join(', ')}`);
    title(profile.name);
    const section = (name, items) => items.length && console.log(`${c.bold}${name}${c.reset}\n${items.map((item) => `  - ${item}`).join('\n')}\n`);
    section('Interview stages', profile.interviewStages);
    section('What they look for', profile.requiredSkills);
    section('Resources', profile.resources);
    section('Agents to use', profile.agents);
  },

  async dedup() {
    const { DedupEngine } = await import('./dedup.js');
    const tracker = ApplicationTracker.load(trackerFile());
    const before = tracker.entries.length;
    tracker.entries = DedupEngine.deduplicate(tracker.entries);
    if (tracker.entries.length !== before) tracker.save(trackerFile());
    console.log(`\n${before - tracker.entries.length} duplicates merged, ${tracker.entries.length} applications left.\n`);
  },

  async doctor() {
    const { PipelineDoctor } = await import('./doctor.js');
    const result = PipelineDoctor.runDiagnostics();
    title('Pipeline check');
    result.checks.forEach((check) => console.log(`  ${check.passed ? `${c.green}ok  ` : `${c.red}FAIL`}${c.reset} ${check.name}`));
    console.log();
    if (!result.passed) process.exitCode = 1;
  },

  async digest() {
    const { ReportGenerator } = await import('./report-generator.js');
    console.log(`\n${ReportGenerator.generateWeeklyDigest(ApplicationTracker.load(trackerFile()).entries)}`);
  },

  help() {
    const rows = [
      ['Track applications', [['tracker', 'List applications'], ['add', 'Add or update an application'], ['status', 'Change a status'], ['due', 'Applications waiting for a follow-up'], ['followup', 'Draft a follow-up email'], ['stats', 'Funnel numbers'], ['digest', 'Weekly summary with to-dos'], ['dedup', 'Merge duplicates']]],
      ['Find jobs', [['search', 'Search public job boards, ranked by your resume'], ['scan', 'List open roles on a company career page'], ['check', 'Check that a posting is still open'], ['match', 'Compare your resume with a posting'], ['deep', 'Company interview profile']]],
      ['Prepare', [['cv', 'Resume as HTML or LaTeX (--latex)'], ['cover', 'Cover letter draft from your resume'], ['outreach', 'LinkedIn note under 300 characters'], ['interview', 'Interview stages and practice questions'], ['upskill', '30-day plan for missing skills'], ['doctor', 'Check the local setup']]]
    ];
    console.log(`\n${c.bold}Usage:${c.reset} career-agents pipeline <command> [options]`);
    for (const [group, commands] of rows) {
      console.log(`\n${c.bold}${group}${c.reset}`);
      commands.forEach(([name, text]) => console.log(`  ${c.green}${name.padEnd(10)}${c.reset} ${text}`));
    }
    console.log('\nSave your resume once with: career-agents resume save <file>\n');
  }
};
COMMANDS.list = COMMANDS.tracker;

export async function runCareerPipelineCLI(subcommand, args = []) {
  const name = !subcommand || ['help', '--help', '-h'].includes(subcommand) ? 'help' : subcommand;
  if (!Object.hasOwn(COMMANDS, name)) {
    fail(`Unknown pipeline command: ${name}`);
    COMMANDS.help();
    return;
  }
  try {
    await COMMANDS[name](args);
  } catch (err) {
    fail(err.message);
  }
}

export default { runCareerPipelineCLI };
