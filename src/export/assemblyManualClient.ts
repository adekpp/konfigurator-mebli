import { transfer } from 'comlink';
import type { AssemblyManualRequest } from './exportWorkerApi';
import { runExportWorker } from './exportWorkerClient';

/** Powtarzalne kadry mogą używać tego samego bufora. Każdy przenosimy do workera raz. */
export function assemblyImageBuffers({ images }: AssemblyManualRequest): ArrayBuffer[] {
  return [...new Set([images.cover.buffer, ...Object.values(images.steps).map((image) => image.buffer)])];
}

export function createAssemblyManualPdf(manual: AssemblyManualRequest, creationDate: Date) {
  return runExportWorker((api) =>
    api.createAssemblyManualPdf(transfer(manual, assemblyImageBuffers(manual)), creationDate),
  );
}
