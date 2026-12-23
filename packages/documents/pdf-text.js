/**
 * Text of a PDF, line by line. The `unpdf` module is passed in by the caller, see pdf.js.
 * It carries its own build of PDF.js that needs no canvas and no worker file, so it also runs on servers without them.
 */

const BULLET_START = /^[\u2022\u25CF\u25AA\u25E6\u2023\u2043\u00B7\uF0B7\uF0A7]\s*(?=\S)/;
const BULLETS = /^[\u2022\u25CF\u25AA\u25E6\u2023\u2043\u00B7\uF0B7\uF0A7o]$/;

/** Puts the pieces of one page into lines, using their positions. */
export function pageLines(items) {
  const lines = [];
  let line = null;
  for (const { str, transform, width, height, hasEOL } of items) {
    if (typeof str !== 'string') continue;
    const [, , , , x, y] = transform;
    const size = height || Math.abs(transform[3]) || line?.size || 10;
    // Text that follows in the file but sits elsewhere on the page starts a new line.
    if (str.trim() && line && Math.abs(y - line.y) > Math.max(size, line.size) * 0.5) line = null;
    if (!line) {
      if (!str.trim()) continue;
      line = { text: '', y, end: x, size };
      lines.push(line);
    }
    const gap = x - line.end;
    if (line.text && str && !/\s$/.test(line.text) && !/^\s/.test(str) && (gap > size * 0.15 || gap < -size)) line.text += ' ';
    line.text += str;
    if (str.trim()) Object.assign(line, { end: x + width, size });
    if (hasEOL) line = null;
  }
  const texts = lines.map((item) => item.text.replace(/\s+/g, ' ').trim().replace(BULLET_START, '\u2022 ')).filter(Boolean);
  // A bullet sign can be a piece of its own. It belongs to the text after it.
  return texts.reduce((all, text) => {
    if (all.length && BULLETS.test(all.at(-1))) all[all.length - 1] = `\u2022 ${text}`;
    else all.push(text);
    return all;
  }, []);
}

/** @returns {Promise<string>} Throws when the file is damaged or protected. */
export async function pdfToText({ getDocumentProxy }, bytes, { maxPages = 50 } = {}) {
  const document = await getDocumentProxy(new Uint8Array(bytes), { isEvalSupported: false, stopAtErrors: false, verbosity: 0 });
  try {
    const pages = [];
    for (let number = 1; number <= Math.min(document.numPages, maxPages); number++) {
      const page = await document.getPage(number);
      pages.push(pageLines((await page.getTextContent()).items).join('\n'));
      page.cleanup();
    }
    return pages.join('\n').trim();
  } finally {
    await document.loadingTask.destroy();
  }
}
