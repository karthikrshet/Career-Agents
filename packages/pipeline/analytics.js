/** Career-Agents Pipeline · funnel numbers from the application tracker. */
const DAY = 86_400_000;
const REACHED_INTERVIEW = ['screening', 'interviewing', 'offer', 'accepted'];

export class PipelineAnalytics {
  static analyzePipeline(entries = []) {
    const stages = { bookmarked: 0, applied: 0, screening: 0, interviewing: 0, offer: 0, accepted: 0, rejected: 0, withdrawn: 0 };
    for (const entry of entries) {
      const status = (entry.status || 'bookmarked').toLowerCase();
      stages[status] = (stages[status] || 0) + 1;
    }
    const scores = entries.map((entry) => entry.fitScore).filter((score) => typeof score === 'number');
    const applied = entries.length - stages.bookmarked;
    const interviews = REACHED_INTERVIEW.reduce((sum, status) => sum + stages[status], 0);
    return {
      totalApplications: entries.length,
      submitted: applied,
      activePipeline: entries.length - stages.rejected - stages.withdrawn - stages.accepted,
      stageBreakdown: stages,
      interviewConversionRate: applied > 0 ? Math.round((interviews / applied) * 100) : 0,
      averageFitScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null
    };
  }

  /** Applications still waiting after `days`, longest wait first. */
  static followUpsDue(entries = [], { days = 7, now = Date.now() } = {}) {
    return entries
      .filter((entry) => ['applied', 'screening'].includes((entry.status || '').toLowerCase()) && !Number.isNaN(Date.parse(entry.appliedDate)))
      .map((entry) => ({ ...entry, daysWaiting: Math.floor((now - Date.parse(entry.appliedDate)) / DAY) }))
      .filter((entry) => entry.daysWaiting >= days)
      .sort((a, b) => b.daysWaiting - a.daysWaiting);
  }
}

export default PipelineAnalytics;
