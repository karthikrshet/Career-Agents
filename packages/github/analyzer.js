/** `career-agents github`. */
import fs from 'fs';
import { getGithubToken, pushFileToRepo, syncPortfolioToGithub } from './api-client.js';
import { fetchGithubProfile, scoreGithubProfile } from './profile.js';
import { loadResume } from '../resume/file-parser.js';
import { generateResumeMarkdown } from '../resume/generator.js';
import { c, fail, scoreColor } from '../core/output.js';

export async function analyzeGithubProfile(username, options = {}) {
  const profile = await fetchGithubProfile(username, { token: getGithubToken(), ...options });
  const rating = scoreGithubProfile(profile);
  return {
    username: profile.username,
    name: profile.name,
    bio: profile.bio,
    publicReposCount: profile.publicRepos,
    followersCount: profile.followers,
    starsCount: profile.stars,
    forksCount: profile.forks,
    languages: profile.languages.map((item) => item.name),
    score: rating.score,
    grade: rating.grade,
    categoryScores: rating.categoryScores,
    strengths: rating.strengths,
    weaknesses: rating.improvements,
    topRepositories: profile.repos.slice(0, 6)
  };
}

async function push([target, filePath, source, message]) {
  const [owner, repo] = String(target || '').split('/');
  if (!owner || !repo || !filePath || !source) return fail('Usage: career-agents github push <owner/repo> <path-in-repo> <local-file-or-text> [commit message]');
  const content = source.length < 1024 && fs.existsSync(source) ? fs.readFileSync(source, 'utf8') : source;
  const result = await pushFileToRepo({ owner, repo, filePath, content, commitMessage: message || `Update ${filePath}` });
  console.log(`${c.green}${result.action === 'created' ? 'Created' : 'Updated'}${c.reset} ${result.path} in ${target}\n${result.contentUrl}`);
}

async function sync([repo = 'career-portfolio', file]) {
  const resume = await loadResume(file);
  if (!resume) return fail('No resume to sync. Usage: career-agents github sync <repo> <resume-file>');
  const result = await syncPortfolioToGithub({ repo, resumeMarkdown: generateResumeMarkdown(resume) });
  console.log(`${c.green}Resume synced${c.reset} to ${result.repoUrl}${result.isPrivate ? ' (private)' : ''}`);
}

export async function runGithubCLI(command, ...args) {
  if (!command) return fail('Usage: career-agents github <username> | push | sync');
  if (command === 'push') return push(args);
  if (command === 'sync') return sync(args);

  const report = await analyzeGithubProfile(command);
  console.log(`\n${c.bold}${report.name}${c.reset} (@${report.username})${report.bio ? `\n${report.bio}` : ''}\n`);
  console.log(`  Profile score ${scoreColor(report.score)}${report.score} / 100 (${report.grade})${c.reset}`);
  for (const [name, score] of Object.entries(report.categoryScores)) console.log(`  ${name.padEnd(14)} ${score}`);
  console.log(`\n  ${report.publicReposCount} repositories, ${report.starsCount} stars, ${report.followersCount} followers`);
  const section = (title, items) => items.length && console.log(`\n${c.bold}${title}${c.reset}\n${items.map((item) => `  - ${item}`).join('\n')}`);
  section('What works', report.strengths);
  section('What to improve', report.weaknesses);
  console.log();
  const { updateLocalProfileScore } = await import('../dashboard/profile-manager.js');
  updateLocalProfileScore('github_score', report.score);
}
