/**
 * Cienki klient workera eksportu dla głównego wątku.
 *
 * Worker ładuje pdfmake i czcionki tylko we własnej paczce, więc główna paczka aplikacji ich nie zawiera
 * (plan, „Wątki i stan”). Wzorzec `new Worker(new URL(…, import.meta.url), { type: 'module' })` musi zostać
 * dosłowny — po nim Vite rozpoznaje i buduje worker.
 */
import { type Remote, releaseProxy, wrap } from 'comlink';
import type { Catalog } from '@/core/catalog/types';
import type { Panel } from '@/core/engine/types';
import type { CutListRow } from '@/core/outputs/types';
import type { ExportWorkerApi } from './exportWorkerApi';
import { panelLabels } from './pdf/labelsData';

export interface ExportWorkerHandle {
  /** Zdalne API workera — każde wywołanie zwraca Promise. */
  readonly api: Remote<ExportWorkerApi>;
  /** Zwalnia proxy comlink i kończy worker. */
  dispose(): void;
}

/** Uruchamia worker eksportu (moduł ES). Wywołujący odpowiada za `dispose()`. */
export function createExportWorker(onError?: () => void): ExportWorkerHandle {
  const worker = new Worker(new URL('../workers/export.worker.ts', import.meta.url), {
    type: 'module',
    name: 'eksport',
  });
  if (onError) {
    worker.addEventListener('error', onError);
    worker.addEventListener('messageerror', onError);
  }
  const api = wrap<ExportWorkerApi>(worker);
  return {
    api,
    dispose() {
      api[releaseProxy]();
      worker.terminate();
    },
  };
}

/** Błąd ładowania modułu workera występuje przed uruchomieniem comlink. */
export async function runExportWorker(generate: (api: Remote<ExportWorkerApi>) => Promise<Uint8Array<ArrayBuffer>>) {
  const failure = Promise.withResolvers<never>();
  const handle = createExportWorker(() => failure.reject(new Error('Nie udało się uruchomić eksportu.')));
  try {
    return await Promise.race([generate(handle.api), failure.promise]);
  } finally {
    handle.dispose();
  }
}

export function createLabelsPdf(
  rows: readonly CutListRow[],
  panels: readonly Panel[],
  catalog: Catalog,
  creationDate: Date,
): Promise<Uint8Array<ArrayBuffer>> {
  return runExportWorker((api) => api.createLabelsPdf(panelLabels(rows, panels, catalog), creationDate));
}
