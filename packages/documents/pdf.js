/**
 * PDF documents with real, selectable text that flows over as many pages as it needs.
 * The pdf-lib module is passed in, because this package is used by projects that install
 * their own copy.
 */
const PAGE = { width: 595.28, height: 841.89, margin: 50 };

const REPLACEMENTS = { '\u00a0': ' ', '\u2011': '-', '\u2010': '-', '\u2212': '-', '\u20b9': 'INR ', '\u2192': '->', '\u2190': '<-', '\u2713': 'Yes', '\u2705': '', '\u2022': '\u2022', '\u25cf': '\u2022', '\u25aa': '\u2022', '\t': '  ' };

/** The built-in PDF fonts only cover Western European characters. */
function createEncoder(font) {
  const supported = new Set(font.getCharacterSet());
  const missing = new Set();
  const encode = (value) => Array.from(String(value ?? '').normalize('NFC').replace(/[\u00a0\u2010\u2011\u2212\u20b9\u2192\u2190\u2713\u2705\u25cf\u25aa\t]/g, (char) => REPLACEMENTS[char]))
    .map((char) => {
      if (supported.has(char.codePointAt(0))) return char;
      if (/\s/.test(char)) return ' ';
      const base = char.normalize('NFD')[0];
      if (supported.has(base.codePointAt(0))) return base;
      if (!/\p{Extended_Pictographic}|\p{M}|\u200d|\ufe0f/u.test(char)) missing.add(char);
      return '';
    }).join('');
  return { encode, missing };
}

/** Creates a small writer that wraps text and adds pages. */
export async function createPdfWriter({ PDFDocument, StandardFonts, rgb }, { title = '', author = '' } = {}) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const { encode, missing } = createEncoder(regular);
  if (title) pdf.setTitle(title);
  if (author) pdf.setAuthor(author);

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;
  const fontOf = (style) => ({ bold, italic }[style] || regular);

  const room = (height) => {
    if (y - height >= PAGE.margin) return;
    page = pdf.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - PAGE.margin;
  };

  function wrap(text, font, size, width) {
    const lines = [];
    let line = '';
    const push = () => {
      if (line) lines.push(line);
      line = '';
    };
    for (const word of text.split(' ').filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) {
        line = next;
        continue;
      }
      push();
      line = word;
      // A word wider than the page, such as a long link, is split.
      while (font.widthOfTextAtSize(line, size) > width) {
        let end = line.length - 1;
        while (end > 1 && font.widthOfTextAtSize(line.slice(0, end), size) > width) end--;
        lines.push(line.slice(0, end));
        line = line.slice(end);
      }
    }
    push();
    return lines;
  }

  const writer = {
    /** Writes text and returns the writer. `right` is placed at the end of the first line. */
    text(value, { size = 10.5, style = '', color = [0.07, 0.07, 0.07], indent = 0, bullet = '', gap = 3, right = '', align = 'left' } = {}) {
      const font = fontOf(style);
      const left = PAGE.margin + indent;
      const rightText = encode(right);
      const rightWidth = rightText ? regular.widthOfTextAtSize(rightText, size) + 14 : 0;
      const lineHeight = size * 1.4;
      const width = PAGE.width - PAGE.margin - left;
      String(value ?? '').split(/\r?\n/).forEach((paragraph, paragraphIndex) => {
        const lines = wrap(encode(paragraph), font, size, width - (paragraphIndex === 0 ? rightWidth : 0));
        (lines.length ? lines : ['']).forEach((line, index) => {
          room(lineHeight);
          y -= lineHeight;
          const x = align === 'center' ? (PAGE.width - font.widthOfTextAtSize(line, size)) / 2 : left;
          // Drawn in reading order and with spaces between, so extracted text reads correctly.
          const first = index === 0 && paragraphIndex === 0;
          if (first && bullet) page.drawText(`${encode(bullet)} `, { x: left - 11, y, size, font: regular, color: rgb(...color) });
          page.drawText(line, { x, y, size, font, color: rgb(...color) });
          if (first && rightText) page.drawText(`  ${rightText}`, { x: PAGE.width - PAGE.margin - regular.widthOfTextAtSize(`  ${rightText}`, size), y, size, font: regular, color: rgb(...color) });
        });
      });
      y -= gap;
      return writer;
    },
    heading(value, { size = 12, keep = 40 } = {}) {
      room(size * 2 + keep);
      y -= 6;
      writer.text(value, { size, style: 'bold', gap: 2 });
      page.drawLine({ start: { x: PAGE.margin, y }, end: { x: PAGE.width - PAGE.margin, y }, thickness: 0.7, color: rgb(0.3, 0.3, 0.3) });
      y -= 5;
      return writer;
    },
    space(height = 6) {
      y -= height;
      return writer;
    },
    async save() {
      return { bytes: await pdf.save(), pages: pdf.getPageCount(), unsupported: [...missing] };
    }
  };
  return writer;
}

export async function resumeToPdf(pdfLib, resume) {
  const { header } = resume;
  const pdf = await createPdfWriter(pdfLib, { title: `${header.name || 'Resume'}`, author: header.name });
  pdf.text(header.name || 'Resume', { size: 20, style: 'bold', gap: 2 });
  const contact = [header.email, header.phone, header.location, header.linkedin, header.github, header.website].filter(Boolean).join('  |  ');
  if (contact) pdf.text(contact, { size: 9.5, gap: 4 });
  if (resume.summary) pdf.heading('Summary').text(resume.summary);
  if (resume.skills.length) pdf.heading('Skills').text(resume.skills.join(', '));
  const entries = (title, items) => {
    if (!items.length) return;
    pdf.heading(title);
    for (const { name, right, sub, bullets } of items) {
      pdf.text(name, { style: 'bold', right, gap: 0 });
      if (sub) pdf.text(sub, { style: 'italic', gap: 1 });
      bullets.forEach((bullet) => pdf.text(bullet, { indent: 14, bullet: '\u2022', gap: 1.5 }));
      pdf.space(4);
    }
  };
  entries('Experience', resume.experience.map((job) => ({ name: job.role || job.company, right: job.duration, sub: [job.role ? job.company : '', job.location].filter(Boolean).join(', '), bullets: job.bullets })));
  entries('Projects', resume.projects.map((project) => ({ name: project.name, right: '', sub: project.tech_stack, bullets: project.bullets })));
  entries('Education', resume.education.map((item) => ({ name: item.degree || item.institution, right: item.duration, sub: [item.degree ? item.institution : '', item.gpa ? `GPA ${item.gpa}` : ''].filter(Boolean).join(', '), bullets: [] })));
  for (const [title, items] of [['Certifications', resume.certifications], ['Achievements', resume.achievements]]) {
    if (items.length) {
      pdf.heading(title);
      items.forEach((item) => pdf.text(item, { indent: 14, bullet: '\u2022', gap: 1.5 }));
    }
  }
  return pdf.save();
}

const inline = (text) => text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '$1 ($2)').replace(/(\*\*|__|`)/g, '').replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|[.,;:!?]|$)/g, '$1$2');

/** Headings, lists, quotes, tables (as rows) and paragraphs. */
export async function markdownToPdf(pdfLib, markdown, { title = '' } = {}) {
  const pdf = await createPdfWriter(pdfLib, { title });
  if (title) pdf.text(title, { size: 18, style: 'bold', gap: 8 });
  let code = false;
  for (const raw of String(markdown || '').split(/\r?\n/)) {
    if (/^\s*```/.test(raw)) {
      code = !code;
      continue;
    }
    const line = raw.trimEnd();
    if (code) pdf.text(line || ' ', { size: 9, indent: 12, gap: 0 });
    else if (!line.trim()) pdf.space(5);
    else if (/^#{1,6}\s/.test(line)) {
      const text = inline(line.replace(/^#+\s*/, ''));
      if (text !== title) pdf.heading(text, { size: line.startsWith('# ') ? 15 : line.startsWith('## ') ? 13 : 11.5 });
    } else if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      const [, indent, marker, text] = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
      const number = /\d/.test(marker);
      pdf.text(number ? `${marker} ${inline(text)}` : inline(text), { indent: 14 + Math.min(3, Math.floor(indent.length / 2)) * 12, bullet: number ? '' : '\u2022', gap: 1.5 });
    } else if (/^\s*\|/.test(line)) {
      if (!/^\s*\|[\s:|-]+\|?\s*$/.test(line)) pdf.text(line.split('|').slice(1, -1).map((cell) => inline(cell.trim())).join('   |   '), { size: 9.5, gap: 2 });
    } else if (/^(-{3,}|\*{3,})$/.test(line.trim())) pdf.space(8);
    else pdf.text(inline(line.replace(/^>\s?/, '')), { style: line.startsWith('>') ? 'italic' : '', gap: 3 });
  }
  return pdf.save();
}
