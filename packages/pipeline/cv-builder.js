/** Career-Agents Pipeline · resume documents as HTML and LaTeX. */
import { normalizeResume } from '../resume/parse.js';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

const LATEX_ESCAPES = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', $: '\\$', '&': '\\&', '#': '\\#', _: '\\_', '%': '\\%', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}', '<': '\\textless{}', '>': '\\textgreater{}', '₹': 'INR ', '€': 'EUR ', '£': '\\pounds{}', '–': '--', '—': '---', '“': '``', '”': "''", '‘': '`', '’': "'", '•': '\\textbullet{}' };
export const escapeLatex = (value) => String(value ?? '').replace(/[\\{}$&#_%~^<>₹€£–—“”‘’•]/g, (char) => LATEX_ESCAPES[char]);

/** Accepts the resume JSON format and the older flat profile format (name, title, dates). */
function toResume(profile) {
  const source = profile || {};
  const resume = normalizeResume({
    ...source,
    header: source.header || source.basics || source,
    experience: (source.experience || source.work || []).map((job) => ({ ...job, role: job.role || job.title || job.position, duration: job.duration || job.dates })),
    education: (source.education || []).map((item) => ({ ...item, duration: item.duration || item.dates })),
    projects: (source.projects || []).map((project) => ({ ...project, tech_stack: project.tech_stack || project.technologies, bullets: project.bullets || (project.description ? [project.description] : []) }))
  });
  return { ...resume, title: source.title || source.header?.title || '', location: source.location || source.header?.location || '' };
}

const linkHref = (value) => {
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    return new URL(url).href;
  } catch {
    return '';
  }
};

export class CVBuilder {
  static generateHTML(profile) {
    const resume = toResume(profile);
    const h = escapeHtml;
    const link = (value) => (value ? `<a href="${h(linkHref(value))}">${h(value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '');
    const contact = [h(resume.location), resume.header.email && `<a href="mailto:${h(resume.header.email)}">${h(resume.header.email)}</a>`, h(resume.header.phone), link(resume.header.linkedin), link(resume.header.github), link(resume.header.website)].filter(Boolean);
    const section = (title, body) => (body ? `\n  <section>\n    <h2>${title}</h2>\n${body}\n  </section>` : '');
    const bulletList = (bullets) => (bullets.length ? `\n      <ul>\n${bullets.map((item) => `        <li>${h(item)}</li>`).join('\n')}\n      </ul>` : '');
    const entry = (title, right, sub, bullets) => `    <div class="item">
      <div class="row"><strong>${h(title)}</strong><span>${h(right)}</span></div>${sub ? `\n      <div class="sub">${h(sub)}</div>` : ''}${bulletList(bullets)}
    </div>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${h(resume.header.name || 'Resume')}</title>
  <style>
    @page { size: A4; margin: 14mm 15mm; }
    body { font: 10.5pt/1.45 Arial, Helvetica, sans-serif; color: #111; max-width: 800px; margin: 0 auto; padding: 24px; }
    h1 { font-size: 20pt; margin: 0; }
    h2 { font-size: 11.5pt; text-transform: uppercase; letter-spacing: .04em; border-bottom: 1px solid #111; margin: 16px 0 8px; padding-bottom: 2px; }
    .contact { margin-top: 4px; }
    .item { margin-bottom: 10px; break-inside: avoid; }
    .row { display: flex; justify-content: space-between; gap: 16px; }
    .sub { font-style: italic; }
    ul { margin: 4px 0 0 18px; padding: 0; }
    a { color: inherit; text-decoration: none; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <header>
    <h1>${h(resume.header.name || '[Your name]')}</h1>${resume.title ? `\n    <div>${h(resume.title)}</div>` : ''}
    <div class="contact">${contact.join(' | ')}</div>
  </header>${section('Summary', resume.summary && `    <p>${h(resume.summary)}</p>`)}${section('Skills', resume.skills.length ? `    <p>${resume.skills.map(h).join(', ')}</p>` : '')}${section('Experience', resume.experience.map((job) => entry(job.role || job.company, job.duration, [job.role ? job.company : '', job.location].filter(Boolean).join(', '), job.bullets)).join('\n'))}${section('Projects', resume.projects.map((project) => entry(project.name, '', project.tech_stack, project.bullets)).join('\n'))}${section('Education', resume.education.map((item) => entry(item.degree || item.institution, item.duration, [item.degree ? item.institution : '', item.location, item.gpa && `GPA ${item.gpa}`].filter(Boolean).join(', '), [])).join('\n'))}${section('Certifications', resume.certifications.length ? `    <ul>\n${resume.certifications.map((item) => `      <li>${h(item)}</li>`).join('\n')}\n    </ul>` : '')}${section('Achievements', resume.achievements.length ? `    <ul>\n${resume.achievements.map((item) => `      <li>${h(item)}</li>`).join('\n')}\n    </ul>` : '')}
</body>
</html>
`;
  }

  static generateLaTeX(profile) {
    const resume = toResume(profile);
    const t = escapeLatex;
    const items = (bullets) => (bullets.length ? `\n\\begin{itemize}\n${bullets.map((item) => `  \\item ${t(item)}`).join('\n')}\n\\end{itemize}` : '');
    const section = (title, body) => (body ? `\n\\section*{${title}}\n${body}\n` : '');
    const entry = (title, right, sub, bullets) => `\\textbf{${t(title)}} \\hfill ${t(right)}${sub ? ` \\\\\n\\textit{${t(sub)}}` : ''}${items(bullets)}\\par\\vspace{4pt}`;
    const contact = [resume.location, resume.header.email, resume.header.phone, resume.header.linkedin, resume.header.github, resume.header.website].filter(Boolean).map(t).join(' $|$ ');

    return `\\documentclass[a4paper,10pt]{article}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=0.75in]{geometry}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlist{nosep,leftmargin=1.4em}
\\begin{document}

\\begin{center}
{\\LARGE \\textbf{${t(resume.header.name || '[Your name]')}}} \\\\[4pt]
${contact}
\\end{center}
${section('Summary', t(resume.summary))}${section('Skills', resume.skills.map(t).join(', '))}${section('Experience', resume.experience.map((job) => entry(job.role || job.company, job.duration, [job.role ? job.company : '', job.location].filter(Boolean).join(', '), job.bullets)).join('\n\n'))}${section('Projects', resume.projects.map((project) => entry(project.name, '', project.tech_stack, project.bullets)).join('\n\n'))}${section('Education', resume.education.map((item) => entry(item.degree || item.institution, item.duration, [item.degree ? item.institution : '', item.gpa && `GPA ${item.gpa}`].filter(Boolean).join(', '), [])).join('\n\n'))}${section('Certifications', items(resume.certifications).trim())}${section('Achievements', items(resume.achievements).trim())}
\\end{document}
`;
  }
}

export default CVBuilder;
