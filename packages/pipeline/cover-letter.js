/** Career-Agents Pipeline · cover letter drafts built from the candidate's own resume. */
import { skillSet } from '../core/skills.js';
import { hasNumber, matchResumeToJob, normalizeResume } from '../resume/analyze.js';

const joinList = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** The resume bullets that say most about this job. Numbers and shared skills rank higher. */
export function pickHighlights(resume, jobDescription = '', count = 2) {
  const wanted = jobDescription ? skillSet(jobDescription) : new Set();
  return [...resume.experience.map((job) => ({ place: job.company, bullets: job.bullets })), ...resume.projects.map((project) => ({ place: project.name, bullets: project.bullets }))]
    .flatMap(({ place, bullets }) => bullets.map((bullet) => ({
      place,
      bullet,
      score: [...skillSet(bullet)].filter((skill) => wanted.has(skill)).length * 2 + (hasNumber(bullet) ? 3 : 0)
    })))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, count);
}

export class CoverLetterBuilder {
  /** Facts that are not in the resume are left as [placeholders]. */
  static generateCoverLetter({ candidate = {}, jobTitle = '', companyName = '', jobDescription = '', highlights = [], whyCompany = '' } = {}) {
    const resume = normalizeResume(candidate.header ? candidate : { ...candidate, header: candidate });
    const name = resume.header.name || '[Your name]';
    const title = jobTitle || '[job title]';
    const company = companyName || '[company]';
    const match = jobDescription ? matchResumeToJob(resume, jobDescription) : null;
    const strengths = (match ? match.matched : resume.skills).slice(0, 4);
    const current = resume.experience[0];
    const background = current?.role ? `I am ${/^[aeiou]/i.test(current.role) ? 'an' : 'a'} ${current.role}${current.company ? ` at ${current.company}` : ''}` : 'I am [your current role]';
    const evidence = highlights.length
      ? highlights.map((item) => `- ${item}`)
      : pickHighlights(resume, jobDescription, 3).map((item) => `- ${item.bullet.replace(/[.\s]+$/, '')}${item.place ? ` (${item.place})` : ''}`);

    return [
      name,
      [resume.header.email, resume.header.phone, resume.header.linkedin || resume.header.website].filter(Boolean).join(' | ') || '[email] | [phone]',
      '',
      `Dear ${company} hiring team,`,
      '',
      `I am applying for the ${title} role. ${background}${strengths.length ? `, and I work with ${joinList(strengths)}` : ''}.`,
      '',
      'The work most relevant to this role:',
      ...(evidence.length ? evidence : ['- [An achievement that matches the job, with a number]', '- [A second one]']),
      '',
      whyCompany || `[Why ${company}: one specific thing about its product, team or problem that you want to work on.]`,
      '',
      'I would be glad to talk through any of this. Thank you for reading.',
      '',
      name
    ].join('\n');
  }
}

export default CoverLetterBuilder;
