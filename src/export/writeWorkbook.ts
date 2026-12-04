import writeExcelFile from 'write-excel-file/universal';
import type { WorkbookSheet } from './xlsxCells';

/** Ten sam zapis OOXML w workerze przeglądarki i w testach w Node. */
export function writeWorkbook(sheets: WorkbookSheet[]): Promise<Blob> {
  return writeExcelFile(sheets).toBlob();
}
