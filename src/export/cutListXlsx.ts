import type { Cell, Sheet } from 'write-excel-file/universal';
import {
  type CutListCell,
  type CutListExportInput,
  cutListIntroduction,
  cutListTables,
} from '@/core/outputs/exporters/cutListTables';

const COLUMN_WIDTHS = [7, 32, 22, 10, 30, 7, 13, 14, 8, 12, 21, 21, 21, 21, 46, 13, 13, 46, 30];

function safeText(value: string): string {
  return value.toWellFormed().replace(/[\p{Cc}\ufffe\uffff]/gu, (char) => ('\t\n\r'.includes(char) ? char : '�'));
}

function dataCell(value: CutListCell): Cell {
  // Dane tekstowe trafiają do shared strings. Format 'Formula' nie jest używany nawet dla znaków = lub + na początku.
  return typeof value === 'string' ? { type: String, value: safeText(value) } : value;
}

function sheetName(raw: string, used: Set<string>): string {
  const cleaned = safeText(raw)
    .replace(/[:\\/?*[\]\s]+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '');
  const base = cleaned || 'Materiał';
  for (let index = 1; ; index++) {
    const suffix = index > 1 ? ` ${index}` : '';
    const candidate = `${base
      .slice(0, 31 - suffix.length)
      .toWellFormed()
      .trimEnd()
      .replace(/'+$/g, '')}${suffix}`;
    const normalized = candidate.toLocaleLowerCase('pl-PL');
    if (!used.has(normalized)) {
      used.add(normalized);
      return candidate;
    }
  }
}

function heading(value: string, columnSpan: number, bold: boolean): Cell {
  return { type: String, value: safeText(value), columnSpan, ...(bold ? { fontWeight: 'bold' } : {}) };
}

function summaryRow(row: readonly CutListCell[]): Cell[] {
  const [first, ...rest] = row;
  if (typeof first !== 'string') return row.map(dataCell);
  return [
    heading(first, rest.length ? 4 : COLUMN_WIDTHS.length, rest.length > 0),
    null,
    null,
    null,
    ...rest.map(dataCell),
  ];
}

export function cutListWorkbookSheets(input: CutListExportInput): Sheet<Blob>[] {
  const used = new Set<string>();
  const intro = cutListIntroduction(input).map(summaryRow);
  return cutListTables(input).map((table) => ({
    sheet: sheetName(table.name, used),
    columns: COLUMN_WIDTHS.map((width) => ({ width })),
    orientation: 'landscape',
    data: [
      ...intro,
      [],
      [heading(table.name, COLUMN_WIDTHS.length, true)],
      table.header.map((value) => ({ type: String, value, fontWeight: 'bold' })),
      ...table.rows.map((row) => row.map(dataCell)),
      [],
      ...table.footer.map(summaryRow),
    ],
  }));
}

/** Wczytuje bibliotekę dopiero przy eksporcie, także w przeglądarce. */
export async function makeCutListWorkbook(input: CutListExportInput): Promise<Blob> {
  const sheets = cutListWorkbookSheets(input);
  if (!sheets.length) throw new RangeError('Brak formatek do eksportu');
  const { default: writeExcelFile } = await import('write-excel-file/universal');
  return writeExcelFile(sheets).toBlob();
}
