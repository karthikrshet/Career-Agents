/** Turns the HTML that mammoth makes from a .docx into text the resume parser understands. */
export function docxHtmlToText(html) {
  return String(html)
    .replace(/<li[^>]*>/g, '\n- ').replace(/<h[1-6][^>]*>/g, '\n\n## ').replace(/<\/(p|h[1-6]|ul|ol|tr)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
}
