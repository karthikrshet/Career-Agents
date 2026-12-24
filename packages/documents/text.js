import { decodeEntities, stripTags } from '../core/text.js';

const BLOCKS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'tr']);

/** Turns the HTML that mammoth makes from a .docx into text the resume parser understands. */
export function docxHtmlToText(html) {
  return decodeEntities(stripTags(html, (name, closing) => {
    if (closing) return BLOCKS.has(name) ? '\n' : '';
    if (name === 'li') return '\n- ';
    if (/^h[1-6]$/.test(name)) return '\n\n## ';
    return name === 'br' ? '\n' : '';
  })).trim();
}
