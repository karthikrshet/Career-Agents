/** Career-Agents Pipeline · compares a resume with a job description. */
import { parseJobDescription } from '../core/skills.js';
import { analyzeResume, matchResumeToJob, normalizeResume } from '../resume/analyze.js';

export class JDMatcher {
  static extractRequirements(jdText) {
    if (!jdText || typeof jdText !== 'string') return { skills: [], qualifications: [], raw: '' };
    const { skills, required, preferred, qualifications, minYears, wordCount } = parseJobDescription(jdText);
    return { skills, required, preferred, qualifications, minYears, wordCount };
  }

  /** `readinessScore` is null when the job names no known skill, or when there is no resume. */
  static evaluateMatch(candidate, jdText, company = '', role = '') {
    const hasResume = Boolean(candidate && (typeof candidate === 'string' ? candidate.trim() : Object.keys(candidate).length));
    const resume = typeof candidate === 'string' ? candidate : normalizeResume(candidate);
    const match = matchResumeToJob(hasResume ? resume : '', jdText);
    return {
      company,
      role,
      hasResume,
      readinessScore: hasResume ? match.score : null,
      strengths: hasResume ? match.matched : [],
      gaps: hasResume ? match.missing : [],
      requiredGaps: hasResume ? match.missingRequired : [],
      skills: match.skills,
      extractedSkills: match.skills.map((item) => item.skill),
      qualifications: match.qualifications,
      minYears: match.minYears
    };
  }

  /**
   * Structured report, blocks A to G. Every line comes from the resume, the posting or the
   * posting check; a block with no data says so.
   * @param {{ status: string, reason: string, ageDays: number|null, job?: object|null }} [posting] Result of checkPosting().
   */
  static generateReport(candidate, jdText, company = '', role = '', posting = null) {
    const match = JDMatcher.evaluateMatch(candidate, jdText, company, role);
    const analysis = match.hasResume ? analyzeResume(candidate, { targetRole: role, jobDescription: jdText }) : null;
    const lines = [];
    const add = (...items) => lines.push(...items);
    const bullets = (items, empty) => (items.length ? items.map((item) => `- ${item}`) : [`- ${empty}`]);

    add(`# Job fit report: ${role || 'Role not given'}${company ? ` at ${company}` : ''}`, '');
    if (!match.hasResume) add('No resume was given, so this report covers the posting only. Add `--resume <file>` to compare it with yours.', '');
    else if (match.readinessScore === null) add('**Skill match: not scored.** The posting names no skill this tool recognises.', '');
    else add(`**Skill match: ${match.readinessScore}%** (${match.strengths.length} of ${match.skills.length} skills; required skills count double)`, '');

    add('## A. What the job asks for', '');
    const required = match.skills.filter((item) => item.required).map((item) => item.skill);
    const preferred = match.skills.filter((item) => !item.required).map((item) => item.skill);
    add(`- Required: ${required.join(', ') || 'no named skills found'}`);
    if (preferred.length) add(`- Nice to have: ${preferred.join(', ')}`);
    add(`- Experience: ${match.minYears ? `${match.minYears}+ years` : 'not stated'}`, '');

    add('## B. What your resume shows', '');
    if (!match.hasResume) add('- Not compared.');
    else {
      const stated = match.skills.filter((item) => item.evidence === 'stated');
      const implied = match.skills.filter((item) => item.evidence === 'implied');
      add(...bullets(stated.map((item) => `${item.skill} (named ${item.mentionsInResume === 1 ? 'once' : `${item.mentionsInResume} times`})`), 'None of the listed skills.'));
      if (implied.length) add(`- Shown indirectly, so name them: ${implied.map((item) => item.skill).join(', ')}`);
    }
    add('', '## C. Gaps', '');
    if (!match.hasResume) add('- Not compared.');
    else add(...bullets(match.skills.filter((item) => !item.matched).map((item) => `${item.skill}${item.required ? ' (required)' : ' (nice to have)'}`), 'None among the named skills.'));

    add('', '## D. Resume changes before you apply', '');
    if (analysis) add(...bullets(analysis.recommendations.slice(0, 5).map((item) => item.message), 'Nothing stands out.'));
    else add('- Add a resume to get suggestions.');

    add('', '## E. Bullets to rewrite', '');
    if (analysis) {
      add(...bullets(analysis.weakBullets.slice(0, 3).map((item) => `"${item.original}"\n  Try: ${item.suggestion}`), 'Your bullets already name an action and a result.'));
      if (analysis.weakBullets.length) add('', 'Fill each [placeholder] with a real figure, or remove it.');
    } else add('- Add a resume to get suggestions.');

    add('', '## F. Interview stories to prepare', '');
    add(...bullets((required.length ? required : match.extractedSkills).slice(0, 5).map((skill) => `A time you used ${skill}: the situation, what you did, and the result.`), 'Pick three projects and prepare the situation, your action and the result for each.'));

    add('', '## G. Is the posting still open?', '');
    if (!posting) add('- Not checked. Pass `--url <posting-link>` to check it.');
    else {
      add(`- ${posting.status === 'open' ? 'Open' : posting.status === 'closed' ? 'Closed' : 'Unknown'}: ${posting.reason}`);
      if (posting.ageDays !== null && posting.ageDays !== undefined) add(`- First posted ${posting.ageDays} day${posting.ageDays === 1 ? '' : 's'} ago.${posting.ageDays > 60 ? ' Ask the recruiter whether the role is still being filled.' : ''}`);
      if (posting.job?.salary) add(`- Pay on the posting: ${posting.job.salary}`);
    }
    if (/\b(visa|sponsor|work authori[sz]ation|right to work|citizen)/i.test(jdText || '')) add('- The posting mentions work authorization. Read that part before you apply.');
    return `${lines.join('\n')}\n`;
  }
}

export default JDMatcher;
