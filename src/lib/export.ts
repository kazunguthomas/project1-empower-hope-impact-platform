/**
 * Download an array of objects as a CSV file.
 */
export function downloadCSV<T extends Record<string, unknown>>(
  rows: T[],
  filename: string,
  columnMap?: Array<{ key: keyof T; label: string }>
): void {
  if (rows.length === 0) {
    const blob = new Blob(['No data'], { type: 'text/csv' });
    triggerDownload(blob, filename);
    return;
  }

  const cols = columnMap || (Object.keys(rows[0]).map((k) => ({ key: k as keyof T, label: k })));
  const header = cols.map((c) => escapeCSV(c.label)).join(',');
  const body = rows.map((row) =>
    cols.map((c) => escapeCSV(String(row[c.key] ?? ''))).join(',')
  ).join('\n');
  const csv = `${header}\n${body}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Download arbitrary text content as a file.
 */
export function downloadText(content: string, filename: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  triggerDownload(blob, filename);
}

/**
 * Download JSON data as a formatted file.
 */
export function downloadJSON(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  downloadText(json, filename, 'application/json');
}
