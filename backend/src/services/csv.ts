/**
 * Minimal CSV writer. Cells that start with = + - @ (or tab/CR) are prefixed with an
 * apostrophe so spreadsheet apps can't execute them as formulas (CSV injection).
 * Employee names are user-supplied, so this matters.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Byte-order mark so Excel reads the file as UTF-8 (Arabic names). */
const BOM = String.fromCharCode(0xfeff);

export function toCsv(header: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  const lines = [header, ...rows].map((r) => r.map(escapeCell).join(','));
  return BOM + lines.join('\r\n') + '\r\n';
}
