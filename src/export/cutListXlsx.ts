import {
  type CutListCell,
  type CutListExportInput,
  cutListIntroduction,
  cutListTables,
} from '@/core/outputs/exporters/cutListTables';
import { dataCell, safeText, type WorkbookCell, type WorkbookSheet } from './xlsxCells';

const COLUMN_WIDTHS = [7, 32, 22, 10, 30, 7, 13, 14, 8, 12, 21, 21, 21, 21, 46, 13, 13, 46, 30];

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

function heading(value: string, columnSpan: number, bold: boolean): WorkbookCell {
  return { value: safeText(value), columnSpan, ...(bold ? { fontWeight: 'bold' } : {}) };
}

function summaryRow(row: readonly CutListCell[]): WorkbookCell[] {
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

export function cutListWorkbookSheets(input: CutListExportInput, prefix = ''): WorkbookSheet[] {
  const used = new Set<string>();
  const intro = cutListIntroduction(input).map(summaryRow);
  return cutListTables(input).map((table) => ({
    sheet: sheetName(prefix + table.name, used),
    columns: COLUMN_WIDTHS.map((width) => ({ width })),
    orientation: 'landscape',
    data: [
      ...intro,
      [],
      [heading(prefix + table.name, COLUMN_WIDTHS.length, true)],
      table.header.map((value) => ({ value, fontWeight: 'bold' as const })),
      ...table.rows.map((row) => row.map(dataCell)),
      [],
      ...table.footer.map(summaryRow),
    ],
  }));
}

/** Zapis bezpośredni, również w Node. Interfejs przeglądarkowy wysyła te same arkusze do workera. */
export async function makeCutListWorkbook(input: CutListExportInput): Promise<Blob> {
  const sheets = cutListWorkbookSheets(input);
  if (!sheets.length) throw new RangeError('Brak formatek do eksportu');
  const { writeWorkbook } = await import('./writeWorkbook');
  return writeWorkbook(sheets);
}
