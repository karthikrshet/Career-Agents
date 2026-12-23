/** Excel workbooks. The exceljs module is passed in by the caller, see pdf.js. */

// Excel runs a cell that starts with one of these as a formula.
export const safeCell = (value) => (typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

const COLORS = { completed: 'FFD9EAD3', 'in progress': 'FFFFF2CC', planned: 'FFDDEBF7' };

export async function tableToXlsx(ExcelJS, { title, columns, rows, colorBy = '' }) {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(String(title || 'Sheet').replace(/[\\/*?:[\]]/g, ' ').slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = columns.map((column) => ({ header: column.header, key: column.key, width: column.width || 20 }));
  sheet.getRow(1).font = { bold: true };
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  for (const item of rows) {
    const row = sheet.addRow(Object.fromEntries(columns.map((column) => [column.key, safeCell(Array.isArray(item[column.key]) ? item[column.key].join('\n') : item[column.key] ?? '')])));
    row.alignment = { vertical: 'top', wrapText: true };
    const color = colorBy && COLORS[String(item[colorBy] || '').toLowerCase()];
    if (color) row.getCell(colorBy).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
  }
  return workbook.xlsx.writeBuffer();
}
