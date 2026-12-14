/**
 * CSV for Excel (PL): semicolon separator, UTF-8 BOM, quoted cells.
 * Cells starting with = + - @ are prefixed with ' so a spreadsheet never runs them as formulas.
 */
export function downloadCsv<T>(filename: string, rows: T[], columns: [header: string, value: (row: T) => string | number | undefined | null][]) {
  const cell = (v: string | number | undefined | null) => {
    if (v === undefined || v === null) return '""';
    if (typeof v === 'number') return `"${String(v).replace('.', ',')}"`;
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [columns.map(([h]) => cell(h)).join(';'), ...rows.map((r) => columns.map(([, f]) => cell(f(r))).join(';'))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
