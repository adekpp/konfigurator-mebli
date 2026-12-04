/**
 * Kontrakt workera eksportu (comlink).
 *
 * Typ leży w strefie `export`, bo klient (`exportWorkerClient.ts`) nie może importować strefy `workers`
 * (tests/architecture/boundaries.test.ts); `src/workers/export.worker.ts` implementuje ten interfejs.
 */
import type { DrillingDocuments } from '@/drawings/drilling';
import type { CalibrationSheetOptions } from './pdf/calibrationSheet';
import type { PanelLabel } from './pdf/labelsData';
import type { DoorOrderForm } from './slidingDoorFiles';

export interface ExportWorkerApi {
  /** Arkusz kalibracyjny A4 (spike #17) jako bajty PDF. */
  createCalibrationSheetPdf(options: CalibrationSheetOptions): Promise<Uint8Array<ArrayBuffer>>;
  createLabelsPdf(panels: readonly PanelLabel[], creationDate: Date): Promise<Uint8Array<ArrayBuffer>>;
  createDoorOrderPdf(order: DoorOrderForm, creationDate: Date): Promise<Uint8Array<ArrayBuffer>>;
  createDrillingPdf(
    kind: 'cards' | 'templates',
    data: DrillingDocuments,
    creationDate: Date,
  ): Promise<Uint8Array<ArrayBuffer>>;
}
