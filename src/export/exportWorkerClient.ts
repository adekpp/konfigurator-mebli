/**
 * Cienki klient workera eksportu dla głównego wątku.
 *
 * Worker ładuje pdfmake i czcionki tylko we własnej paczce, więc główna paczka aplikacji ich nie zawiera
 * (plan, „Wątki i stan”). Wzorzec `new Worker(new URL(…, import.meta.url), { type: 'module' })` musi zostać
 * dosłowny — po nim Vite rozpoznaje i buduje worker.
 */
import { type Remote, releaseProxy, wrap } from 'comlink';
import type { ExportWorkerApi } from './exportWorkerApi';

export interface ExportWorkerHandle {
  /** Zdalne API workera — każde wywołanie zwraca Promise. */
  readonly api: Remote<ExportWorkerApi>;
  /** Zwalnia proxy comlink i kończy worker. */
  dispose(): void;
}

/** Uruchamia worker eksportu (moduł ES). Wywołujący odpowiada za `dispose()`. */
export function createExportWorker(): ExportWorkerHandle {
  const worker = new Worker(new URL('../workers/export.worker.ts', import.meta.url), {
    type: 'module',
    name: 'eksport',
  });
  const api = wrap<ExportWorkerApi>(worker);
  return {
    api,
    dispose() {
      api[releaseProxy]();
      worker.terminate();
    },
  };
}
