/** `career-agents dashboard`. */
import { loadProfile } from './profile-manager.js';
import { ApplicationTracker } from '../pipeline/tracker.js';
import { PipelineAnalytics } from '../pipeline/analytics.js';
import { resolveDataPath } from '../core/data-dir.js';
import { c, scoreColor } from '../core/output.js';

const CHECKS = [
  ['Resume', 'resume_score', 'career-agents review <resume>'],
  ['GitHub', 'github_score', 'career-agents github <username>'],
  ['LinkedIn', 'linkedin_score', 'career-agents linkedin <profile.txt>'],
  ['Interview', 'interview_score', 'career-agents mock <company>']
];

export function displayDashboard() {
  const profile = loadProfile();
  const entries = ApplicationTracker.load(resolveDataPath('pipeline-tracker.md')).entries;
  const stats = PipelineAnalytics.analyzePipeline(entries);
  const due = PipelineAnalytics.followUpsDue(entries);

  console.log(`\n${c.bold}CAREER DASHBOARD${c.reset}\n`);
  for (const [name, key, command] of CHECKS) {
    const score = profile[key];
    if (!score) {
      console.log(`  ${name.padEnd(10)} ${c.gray}not checked yet: ${command}${c.reset}`);
      continue;
    }
    const filled = Math.round(score / 10);
    console.log(`  ${name.padEnd(10)} ${scoreColor(score)}${'█'.repeat(filled)}${'░'.repeat(10 - filled)} ${score}%${c.reset}  ${c.gray}${profile.updated?.[key]?.slice(0, 10) || ''}${c.reset}`);
  }
  if (profile.overall_career_score) console.log(`\n  Average of finished checks: ${profile.overall_career_score}%`);
  console.log(`\n${c.bold}Applications${c.reset}\n  ${stats.totalApplications} tracked, ${stats.activePipeline} active, ${stats.interviewConversionRate}% reached an interview`);
  if (due.length) console.log(`  ${c.yellow}${due.length} waiting for a follow-up:${c.reset} career-agents pipeline due`);
  console.log();
}
