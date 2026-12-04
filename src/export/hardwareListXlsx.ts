import type { Catalog } from '@/core/catalog/types';
import { hardwareListTable } from '@/core/outputs/exporters/hardwareList';
import type { BillOfMaterials } from '@/core/outputs/types';
import { dataCell, type WorkbookSheet } from './xlsxCells';

const COLUMN_WIDTHS = [17, 34, 36, 20, 54, 18, 14, 12, 21, 18, 25, 30, 36, 17, 48];

/** Zestawienie zakupowe z tymi samymi wierszami i nagłówkami co plik CSV. */
export function hardwareListWorkbookSheet(bom: BillOfMaterials, catalog: Catalog): WorkbookSheet {
  const { header, rows } = hardwareListTable(bom, catalog);
  if (!rows.length) throw new RangeError('Brak okuć do eksportu');
  return {
    sheet: 'Lista okuć',
    columns: COLUMN_WIDTHS.map((width) => ({ width })),
    orientation: 'landscape',
    stickyRowsCount: 1,
    data: [header.map((value) => ({ value, fontWeight: 'bold' as const })), ...rows.map((row) => row.map(dataCell))],
  };
}
