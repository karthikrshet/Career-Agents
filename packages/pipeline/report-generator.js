/** Career-Agents Pipeline · weekly summary of the application tracker. */
import { PipelineAnalytics } from './analytics.js';

export class ReportGenerator {
  static generateWeeklyDigest(entries = [], { now = Date.now() } = {}) {
    const stats = PipelineAnalytics.analyzePipeline(entries);
    const due = PipelineAnalytics.followUpsDue(entries, { now });
    const recent = entries.filter((entry) => now - Date.parse(entry.appliedDate) <= 7 * 86_400_000);
    const date = new Date(now).toISOString().slice(0, 10);
    const bookmarked = entries.filter((entry) => entry.status === 'bookmarked');
    const upcoming = entries.filter((entry) => ['screening', 'interviewing'].includes(entry.status));
    const actions = [
      ...due.slice(0, 5).map((entry) => `Follow up with ${entry.company} about ${entry.role} (${entry.daysWaiting} days without an update).`),
      ...upcoming.slice(0, 5).map((entry) => `Prepare for ${entry.company}, ${entry.role} (${entry.status}).`),
      ...bookmarked.slice(0, 5).map((entry) => `Apply or remove: ${entry.company}, ${entry.role}.`)
    ];
    return [
      `# Application digest, ${date}`, '',
      `- Added in the last 7 days: ${recent.length}`,
      `- Active: ${stats.activePipeline} of ${stats.totalApplications}`,
      `- Reached an interview: ${stats.interviewConversionRate}% of ${stats.submitted} submitted`,
      ...(stats.averageFitScore === null ? [] : [`- Average skill match: ${stats.averageFitScore}%`]), '',
      '| Stage | Count |', '|---|---|',
      ...Object.entries(stats.stageBreakdown).map(([stage, count]) => `| ${stage} | ${count} |`), '',
      '## To do', '',
      ...(actions.length ? actions.map((action, index) => `${index + 1}. ${action}`) : ['Nothing is waiting on you.']), ''
    ].join('\n');
  }
}

export default ReportGenerator;
