import type { Sheet } from 'write-excel-file/universal';

/** Arkusze wysyłane do workera zawierają wyłącznie dane klonowalne. */
export type WorkbookCell =
  | string
  | number
  | null
  | { value: string; columnSpan?: number; fontWeight?: 'bold'; wrap?: boolean };

export interface WorkbookSheet extends Pick<Sheet<Blob>, 'sheet' | 'columns' | 'orientation' | 'stickyRowsCount'> {
  data: WorkbookCell[][];
}

/** Zastępuje znaki spoza zakresu tekstu dopuszczalnego w XML 1.0. */
export function safeText(value: string): string {
  return value.toWellFormed().replace(/[\p{Cc}\ufffe\uffff]/gu, (char) => ('\t\n\r'.includes(char) ? char : '�'));
}

/** Kody i nazwy pozostają tekstem, również przy znaku = na początku. Ilości zachowują typ liczbowy. */
export function dataCell(value: string | number | null): string | number | null {
  return typeof value === 'string' ? safeText(value) : value;
}
