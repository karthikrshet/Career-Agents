/** Small text helpers without Node APIs. They take time in proportion to the text, whatever it contains. */

/** Removes characters that match `pattern` from the end. A regular expression with "$" can be very slow on long runs. */
export function trimEndMatching(text, pattern) {
  const characters = [...text];
  let end = characters.length;
  while (end > 0 && pattern.test(characters[end - 1])) end--;
  return end === characters.length ? text : characters.slice(0, end).join('');
}

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', bull: '•', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };

export function decodeEntities(text) {
  return String(text || '').replace(/&(#x?[0-9a-f]{1,8}|[a-z]{1,10});/gi, (whole, code) => {
    if (code[0] !== '#') return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
    const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : '';
  });
}

/**
 * Walks through HTML and keeps its text. `onTag(name, closing)` returns what stands in for a tag.
 * The content of scripts and styles is dropped. The result is text: escape it again before putting it in a page.
 */
export function stripTags(html, onTag = () => '') {
  const source = String(html || '');
  const lower = source.toLowerCase();
  let out = '';
  let at = 0;
  while (at < source.length) {
    const open = source.indexOf('<', at);
    if (open === -1) return out + source.slice(at);
    out += source.slice(at, open);
    // "a < b" is text.
    if (!/[a-z/!?]/i.test(source[open + 1] || '')) {
      out += '<';
      at = open + 1;
      continue;
    }
    const close = source.indexOf('>', open);
    if (close === -1) return out;
    const closing = source[open + 1] === '/';
    const name = /^[a-z][a-z0-9]*/.exec(lower.slice(open + (closing ? 2 : 1), open + 20))?.[0] ?? '';
    at = close + 1;
    if (!closing && (name === 'script' || name === 'style')) {
      const end = lower.indexOf(`</${name}`, at);
      const after = end === -1 ? -1 : source.indexOf('>', end);
      if (after === -1) return out;
      at = after + 1;
    } else out += onTag(name, closing);
  }
  return out;
}
