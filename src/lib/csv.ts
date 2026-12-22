type Cell = string | number | null | undefined;

/** Text that a spreadsheet would run as a formula is prefixed with an apostrophe. Plain numbers and phone numbers are left alone. */
export function csvCell(v: Cell) {
  let s = String(v ?? '');
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^[+-]?\d[\d\s.]*$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCsv = (rows: Cell[][]) => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
export const csvResponse = (rows: Cell[][], filename: string) =>
  new Response(toCsv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' } });

/** Parses CSV, semicolon CSV or cells pasted from Excel (tabs). Handles quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\ufeff/, ''); const head = src.slice(0, src.search(/\r|\n/) >>> 0);
  const count = (c: string) => head.split(c).length - 1;
  const sep = count('\t') ? '\t' : count(';') > count(',') ? ';' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c !== ''));
}
