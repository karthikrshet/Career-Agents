/** Career-Agents Pipeline · job board access for the CLI and MCP server. */
import { COMPANY_BOARDS, JOB_FEEDS, checkPosting, listJobs, searchJobs } from '../jobs/boards.js';

const label = (source) => (COMPANY_BOARDS[source] || JOB_FEEDS[source])?.name || source;

export class ATSScanner {
  /** @returns {Promise<{ success: boolean, provider: string, count: number, jobs: object[], error?: string }>} */
  static async scan(boardOrQuery = '', provider = 'greenhouse', options = {}) {
    const source = provider.toLowerCase();
    try {
      const jobs = await listJobs(source, boardOrQuery, options);
      return { success: true, provider: label(source), count: jobs.length, jobs };
    } catch (err) {
      return { success: false, provider: label(source), count: 0, jobs: [], error: err.message };
    }
  }

  static search(params) {
    return searchJobs(params);
  }

  static check(url, options) {
    return checkPosting(url, options);
  }
}

export default ATSScanner;
