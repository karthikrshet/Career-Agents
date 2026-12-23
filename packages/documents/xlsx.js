/** Excel workbooks. The JSZip class is passed in by the caller, see pdf.js. */

const COLORS = { completed: 'FFD9EAD3', 'in progress': 'FFFFF2CC', planned: 'FFDDEBF7' };
const FILLS = Object.keys(COLORS);
const MAX_CELL = 32_767;
const TYPES = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const escape = (value) => String(value)
  // Control characters are not allowed in XML at all.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .slice(0, MAX_CELL)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function columnName(index) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** Text is written as text, never as a formula, so a cell that starts with "=" is harmless. */
function cell(value, column, row, style) {
  const at = `r="${columnName(column)}${row}" s="${style}"`;
  if (typeof value === 'number' && Number.isFinite(value)) return `<c ${at}><v>${value}</v></c>`;
  return `<c ${at} t="inlineStr"><is><t xml:space="preserve">${escape(Array.isArray(value) ? value.join('\n') : value ?? '')}</t></is></c>`;
}

/** @returns {Promise<Uint8Array>} One sheet with a bold, fixed header row and filters. */
export async function tableToXlsx(JSZip, { title, columns, rows, colorBy = '' }) {
  const name = String(title || 'Sheet').replace(/[\\/*?:[\]]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet';
  const last = columnName(columns.length - 1);
  // Styles: 0 plain, 1 header, 2 wrapped, 3 and up wrapped with a color.
  const body = rows.map((item, index) => {
    const color = colorBy ? FILLS.indexOf(String(item[colorBy] ?? '').toLowerCase()) : -1;
    return `<row r="${index + 2}">${columns.map((column, at) => cell(item[column.key], at, index + 2, column.key === colorBy && color >= 0 ? 3 + color : 2)).join('')}</row>`;
  }).join('');

  const zip = new JSZip();
  zip.file('[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPES}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPES}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPES}.styles+xml"/></Types>`);
  zip.file('_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file('xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RELATIONS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/workbook.xml', `${XML}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets><sheet name="${escape(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  const fills = FILLS.map((key) => `<fill><patternFill patternType="solid"><fgColor rgb="${COLORS[key]}"/></patternFill></fill>`).join('');
  const wrapped = (fill) => `<xf numFmtId="0" fontId="0" fillId="${fill}" borderId="0" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`;
  zip.file('xl/styles.xml', `${XML}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="${2 + FILLS.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${3 + FILLS.length}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>${wrapped(0)}${FILLS.map((_, index) => wrapped(2 + index)).join('')}</cellXfs></styleSheet>`);
  zip.file('xl/worksheets/sheet1.xml', `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns.map((column, index) => `<col min="${index + 1}" max="${index + 1}" width="${column.width || 20}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${columns.map((column, index) => cell(column.header, index, 1, 1)).join('')}</row>${body}</sheetData><autoFilter ref="A1:${last}${rows.length + 1}"/></worksheet>`);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
