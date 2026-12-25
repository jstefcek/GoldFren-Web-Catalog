import { fileSafe, todayStr } from "../utils";

export function ExportToCSV({ data, columns, t, fileName }) {
  const headers = columns.map(({ header }) => escapeCSVField(t(header) || header));
  const rows = data.map((item) => columns.map(({ key }) => escapeCSVField(item[key])).join(','));
  const content = [headers.join(','), ...rows].join('\r\n');
  const filename = `${fileSafe(t(fileName) || fileName)}_${todayStr()}.csv`;
  downloadCSV(content, filename);
}

function escapeCSVField(field) {
  if (field == null) return '';

  // Protect text cells from spreadsheet formula interpretation.
  const text = String(field);
  const formula = typeof field === 'string' && (/^[\t\r\n]/.test(text) || /^[=+\-@＝＋－＠]/.test(text.trimStart()));
  const value = formula ? "'" + text : text;
  return /[,\r\n"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function downloadCSV(content, filename) {
  const link = document.createElement('a');
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
