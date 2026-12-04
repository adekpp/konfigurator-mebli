/**
 * Kontrakt workera eksportu (comlink).
 *
 * Typ leży w strefie `export`, bo klient (`exportWorkerClient.ts`) nie może importować strefy `workers`
 * (tests/architecture/boundaries.test.ts); `src/workers/export.worker.ts` implementuje ten interfejs.
 */
import type { DrillingDocuments } from '@/drawings/drilling';
import type { AssemblyManualData } from './assemblyManualData';
import type { PackageAsset, PackagePlan } from './packagePlan';
import type { ManualImages } from './pdf/assemblyManual';
import type { CalibrationSheetOptions } from './pdf/calibrationSheet';
import type { PanelLabel } from './pdf/labelsData';
import type { NestingPdfData } from './pdf/nesting';
import type { DoorOrderForm } from './slidingDoorFiles';

export interface AssemblyManualRequest {
  data: AssemblyManualData;
  images: ManualImages;
}

export interface ProjectPackageRequest {
  plan: PackagePlan;
  assets: Partial<Record<PackageAsset, Uint8Array<ArrayBuffer>>>;
  creationDate: Date;
  labels: readonly PanelLabel[];
  nesting: NestingPdfData;
  doorOrder: DoorOrderForm;
  drilling: DrillingDocuments;
  manual?: AssemblyManualRequest;
}

export interface ExportWorkerApi {
  createAssemblyManualPdf(manual: AssemblyManualRequest, creationDate: Date): Promise<Uint8Array<ArrayBuffer>>;
  createProjectPackage(request: ProjectPackageRequest): Promise<Uint8Array<ArrayBuffer>>;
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
