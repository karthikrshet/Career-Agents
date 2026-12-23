/** Resumes as Markdown and plain text. Empty sections are left out. */
import { cleanBullet, alignDate } from './formatter.js';
import { normalizeResume } from './parse.js';

const contactLine = (header) => [header.email, header.phone, header.location, header.linkedin, header.github, header.website].filter(Boolean).join(' | ');
const joined = (...parts) => parts.filter(Boolean).join(' | ');

export function generateResumeMarkdown(data) {
  const resume = normalizeResume(data);
  const section = (title, lines) => (lines.length ? [`## ${title}`, '', ...lines, ''] : []);
  const bullets = (items) => items.map((item) => `- ${cleanBullet(item)}`);
  return [
    `# ${resume.header.name || '[Your name]'}`, '', contactLine(resume.header), '',
    ...section('Summary', resume.summary ? [resume.summary.trim()] : []),
    ...section('Skills', resume.skills.length ? [resume.skills.join(', ')] : []),
    ...section('Experience', resume.experience.flatMap((job) => [`### ${joined(job.role, job.company, alignDate(job.duration))}`, '', ...bullets(job.bullets), ''])),
    ...section('Projects', resume.projects.flatMap((project) => [`### ${joined(project.name, project.tech_stack)}`, '', ...bullets(project.bullets), ''])),
    ...section('Education', resume.education.map((item) => `- ${joined(item.degree, item.institution, alignDate(item.duration), item.gpa && `GPA ${item.gpa}`)}`)),
    ...section('Certifications', resume.certifications.map((item) => `- ${item}`)),
    ...section('Achievements', resume.achievements.map((item) => `- ${item}`))
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function generateResumeText(data) {
  return generateResumeMarkdown(data)
    .replace(/^# (.*)$/m, (_, name) => name.toUpperCase())
    .replace(/^## (.*)$/gm, (_, title) => title.toUpperCase())
    .replace(/^### /gm, '');
}
