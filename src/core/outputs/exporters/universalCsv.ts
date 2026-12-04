import {
  type CutListCell,
  type CutListExportInput,
  cutListIntroduction,
  cutListTables,
  decimalForCutList,
} from './cutListTables';

function encodeCell(cell: CutListCell): string {
  if (cell === null) return '';
  let value = (typeof cell === 'number' ? decimalForCutList(cell) : cell).replace(/\r\n|\r|\n/g, '\r\n');
  // Cudzysłowy CSV zachowują granice pól, lecz Excel nadal może interpretować treść jako formułę.
  if (/^[\t\r\n]/.test(value) || /^[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(value)) value = `'${value}`;
  return /[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** Uniwersalne CSV dla polskiej hurtowni i Excela, kodowane przez aplikację jako UTF-8. */
export function encodeCsvRows(rows: readonly (readonly CutListCell[])[]): string {
  return `\ufeff${rows.map((row) => row.map(encodeCell).join(';')).join('\r\n')}\r\n`;
}

export function universalCsv(input: CutListExportInput): string {
  const rows: (readonly CutListCell[])[] = cutListIntroduction(input);
  for (const table of cutListTables(input)) {
    rows.push([], ['Materiał', table.name], table.header, ...table.rows, [], ...table.footer);
  }
  return encodeCsvRows(rows);
}
