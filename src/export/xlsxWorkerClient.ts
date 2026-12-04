import { releaseProxy, wrap } from 'comlink';
import type { writeWorkbook } from './writeWorkbook';
import type { WorkbookSheet } from './xlsxCells';

/** Uruchamia worker XLSX przy pobieraniu pliku i kończy go po sukcesie lub błędzie. */
export async function writeWorkbookInWorker(sheets: WorkbookSheet[]): Promise<Blob> {
  const worker = new Worker(new URL('../workers/xlsx.worker.ts', import.meta.url), { type: 'module', name: 'xlsx' });
  const failure = Promise.withResolvers<never>();
  const write = wrap<typeof writeWorkbook>(worker);
  worker.onerror = (event) => failure.reject(new Error(event.message));
  worker.onmessageerror = () => failure.reject(new Error('Nie można odczytać wyniku eksportu XLSX.'));
  try {
    return await Promise.race([write(sheets), failure.promise]);
  } finally {
    write[releaseProxy]();
    worker.terminate();
  }
}
