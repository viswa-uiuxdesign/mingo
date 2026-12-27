/**
 * Safe RFC-4180 CSV exporter with spreadsheet formula-injection protection.
 */
function sanitizeCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportRowsToCsv<T extends Record<string, unknown>>(
  filename: string,
  columns: { key: keyof T & string; label: string }[],
  rows: T[]
): void {
  const header = columns.map((c) => sanitizeCell(c.label)).join(',');
  const body = rows.map((row) =>
    columns.map((c) => sanitizeCell(row[c.key])).join(',')
  );
  const csv = [header, ...body].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
