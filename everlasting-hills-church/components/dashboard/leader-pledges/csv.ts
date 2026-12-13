/** One CSV cell, quoted when needed. A leading = + - @ is defused, or a spreadsheet runs it as a formula. */
export function csvCell(value: string | number | null) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
