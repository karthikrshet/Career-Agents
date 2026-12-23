/** Word documents. The docx module is passed in by the caller, see pdf.js. */
const bodyFont = { font: 'Calibri', size: 21 };

export async function resumeToDocx(docx, resume) {
  const { Document, Packer, Paragraph, TextRun, TabStopType, BorderStyle, HeadingLevel, ExternalHyperlink } = docx;
  const text = (value, options = {}) => new TextRun({ text: value, ...bodyFont, ...options });
  const heading = (value) => new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 200, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '444444' } }, children: [text(value, { bold: true, size: 24, color: '111111' })] });
  const bullet = (value) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 30 }, children: [text(value)] });
  const row = (left, right) => new Paragraph({ keepNext: true, tabStops: [{ type: TabStopType.RIGHT, position: 9638 }], children: [text(left, { bold: true }), ...(right ? [text(`\t${right}`)] : [])] });
  const link = (value) => {
    if (!/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(value)) return text(value);
    return new ExternalHyperlink({ link: /^https?:/i.test(value) ? value : `https://${value}`, children: [text(value)] });
  };
  const { header } = resume;
  const contact = [header.email && text(header.email), header.phone && text(header.phone), header.location && text(header.location), ...[header.linkedin, header.github, header.website].filter(Boolean).map(link)].filter(Boolean);
  const children = [
    new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 40 }, children: [text(header.name || 'Resume', { bold: true, size: 40, color: '111111' })] }),
    ...(contact.length ? [new Paragraph({ spacing: { after: 80 }, children: contact.flatMap((item, index) => (index ? [text('  |  '), item] : [item])) })] : [])
  ];
  const sub = (value) => (value ? [new Paragraph({ spacing: { after: 30 }, children: [text(value, { italics: true })] })] : []);
  if (resume.summary) children.push(heading('Summary'), new Paragraph({ children: [text(resume.summary)] }));
  if (resume.skills.length) children.push(heading('Skills'), new Paragraph({ children: [text(resume.skills.join(', '))] }));
  if (resume.experience.length) {
    children.push(heading('Experience'));
    for (const job of resume.experience) children.push(row(job.role || job.company, job.duration), ...sub([job.role ? job.company : '', job.location].filter(Boolean).join(', ')), ...job.bullets.map(bullet));
  }
  if (resume.projects.length) {
    children.push(heading('Projects'));
    for (const project of resume.projects) children.push(row(project.name, ''), ...sub(project.tech_stack), ...project.bullets.map(bullet));
  }
  if (resume.education.length) {
    children.push(heading('Education'));
    for (const item of resume.education) children.push(row(item.degree || item.institution, item.duration), ...sub([item.degree ? item.institution : '', item.gpa ? `GPA ${item.gpa}` : ''].filter(Boolean).join(', ')));
  }
  for (const [title, items] of [['Certifications', resume.certifications], ['Achievements', resume.achievements]]) if (items.length) children.push(heading(title), ...items.map(bullet));
  return Packer.toBuffer(new Document({
    creator: header.name || 'Career Agents',
    title: `${header.name || 'Resume'}`,
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1134, right: 1134 } } }, children }]
  }));
}

export async function markdownToDocx(docx, markdown, { title = '' } = {}) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;
  const levels = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3];
  const runs = (line) => line.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((part) => {
    if (part.startsWith('**')) return new TextRun({ text: part.slice(2, -2), bold: true, ...bodyFont });
    if (part.startsWith('`')) return new TextRun({ text: part.slice(1, -1), font: 'Consolas', size: 20 });
    return new TextRun({ text: part.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '$1 ($2)'), ...bodyFont });
  });
  const children = title ? [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: title, bold: true, size: 36, font: 'Calibri' })] })] : [];
  let code = false;
  for (const line of String(markdown || '').split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      code = !code;
      continue;
    }
    const headingLine = !code && line.match(/^(#{1,6})\s+(.*)$/);
    const listLine = !code && line.match(/^(\s*)[-*+]\s+(.*)$/);
    if (code) children.push(new Paragraph({ children: [new TextRun({ text: line, font: 'Consolas', size: 19 })] }));
    else if (headingLine) children.push(new Paragraph({ heading: levels[Math.min(2, headingLine[1].length - 1)], children: runs(headingLine[2]) }));
    else if (listLine) children.push(new Paragraph({ bullet: { level: Math.min(3, Math.floor(listLine[1].length / 2)) }, children: runs(listLine[2]) }));
    else if (/^\s*\|[\s:|-]+\|?\s*$/.test(line)) continue;
    else if (line.trim()) children.push(new Paragraph({ spacing: { after: 100 }, children: runs(line.trim().replace(/^>\s?/, '')) }));
  }
  return Packer.toBuffer(new Document({ title, sections: [{ children }] }));
}
