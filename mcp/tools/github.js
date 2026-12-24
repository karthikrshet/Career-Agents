/** GitHub: reading profiles, and writing with the user's own token. */
import { createIssue, createPullRequest, createRepository, getGithubToken, pushFileToRepo, syncPortfolioToGithub } from '../../packages/github/api-client.js';
import { analyzeGithubProfile } from '../../packages/github/analyzer.js';
import { generateResumeMarkdown } from '../../packages/resume/generator.js';
import { loadResume } from '../../packages/resume/file-parser.js';
import { READS_WEB, ToolError, WRITES_WEB, required, schema, text } from './shared.js';

const withToken = (run) => (args) => {
  if (!getGithubToken()) throw new ToolError('Set GITHUB_TOKEN in the MCP server configuration first.');
  return run(args);
};

export const githubTools = [
  {
    name: 'github_review',
    title: 'Review a GitHub profile',
    description: 'Read a public GitHub profile: languages, stars, activity, and whether the top repositories have a README, tests in CI and a license.',
    aliases: ['analyze_github_profile'],
    annotations: READS_WEB,
    inputSchema: schema({ username: required('GitHub username or profile link') }, ['username']),
    run: async ({ username }) => {
      const report = await analyzeGithubProfile(username);
      return { ...report, top_languages: report.languages };
    }
  },
  {
    name: 'github_push_file',
    title: 'Commit a file to GitHub',
    description: 'Create or replace one file in a repository. Show the user the content and the repository first.',
    annotations: WRITES_WEB,
    inputSchema: schema({ owner: required('Owner'), repo: required('Repository'), filePath: required('Path in the repository'), content: { type: 'string', maxLength: 1_000_000, description: 'File content' }, commitMessage: text('Commit message'), branch: text('Branch, default main') }, ['owner', 'repo', 'filePath', 'content']),
    run: withToken((args) => pushFileToRepo(args))
  },
  {
    name: 'github_create_repo',
    title: 'Create a GitHub repository',
    description: 'Create a repository. Private unless isPrivate is false.',
    annotations: { ...WRITES_WEB, destructiveHint: false },
    inputSchema: schema({ name: required('Name'), description: text('Description'), isPrivate: { type: 'boolean' }, autoInit: { type: 'boolean' } }, ['name']),
    run: withToken(({ isPrivate = true, ...args }) => createRepository({ ...args, isPrivate }))
  },
  {
    name: 'github_sync_portfolio',
    title: 'Sync the resume to GitHub',
    description: 'Write RESUME.md, and optionally a cover letter and projects, to a repository. A new repository is private unless isPrivate is false.',
    annotations: WRITES_WEB,
    inputSchema: schema({ owner: text('Owner, default you'), repo: text('Repository, default career-portfolio'), resumeMarkdown: text('Resume. Leave out to use the saved one.'), coverLetterMarkdown: text('Cover letter'), projectMarkdown: text('Projects'), isPrivate: { type: 'boolean' } }),
    run: withToken(async ({ resumeMarkdown, ...args }) => {
      const saved = resumeMarkdown ? null : await loadResume();
      if (!resumeMarkdown && !saved && !args.coverLetterMarkdown && !args.projectMarkdown) throw new ToolError('There is nothing to sync. Pass resumeMarkdown or save a resume first.');
      return syncPortfolioToGithub({ ...args, resumeMarkdown: resumeMarkdown || (saved ? generateResumeMarkdown(saved) : '') });
    })
  },
  {
    name: 'github_create_issue',
    title: 'Create a GitHub issue',
    description: 'Open an issue in a repository.',
    annotations: { ...WRITES_WEB, destructiveHint: false },
    inputSchema: schema({ owner: required('Owner'), repo: required('Repository'), title: required('Title'), body: text('Body'), labels: { type: 'array', items: { type: 'string' }, maxItems: 20 } }, ['owner', 'repo', 'title']),
    run: withToken((args) => createIssue(args))
  },
  {
    name: 'github_create_pr',
    title: 'Create a pull request',
    description: 'Open a pull request between two branches.',
    annotations: { ...WRITES_WEB, destructiveHint: false },
    inputSchema: schema({ owner: required('Owner'), repo: required('Repository'), title: required('Title'), head: required('Branch with the changes'), base: text('Target branch, default main'), body: text('Description') }, ['owner', 'repo', 'title', 'head']),
    run: withToken((args) => createPullRequest(args))
  }
];
