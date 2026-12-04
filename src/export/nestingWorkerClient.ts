import { releaseProxy, wrap } from 'comlink';
import type { Catalog } from '@/core/catalog/types';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import type { CutListRow } from '@/core/outputs/types';
import { type MaterialLayout, materialInputs } from '@/nesting/materials';
import type { nestMaterials } from '@/nesting/nestMaterials';

/** Każde przeliczenie ma osobny worker, dzięki czemu anulowanie przerywa także pracę procesora. */
export async function computeNesting(
  rows: readonly CutListRow[],
  catalog: Catalog,
  profile: CuttingServiceProfile,
  signal?: AbortSignal,
): Promise<MaterialLayout[]> {
  signal?.throwIfAborted();
  const inputs = materialInputs(rows, catalog, profile);
  const worker = new Worker(new URL('../workers/nesting.worker.ts', import.meta.url), {
    type: 'module',
    name: 'rozkrój',
  });
  const failure = Promise.withResolvers<never>();
  const onAbort = () => failure.reject(signal?.reason);
  const calculate = wrap<typeof nestMaterials>(worker);
  signal?.addEventListener('abort', onAbort, { once: true });
  worker.onerror = (event) => failure.reject(new Error(event.message));
  worker.onmessageerror = () => failure.reject(new Error('Nie można odczytać wyniku rozkroju.'));
  try {
    return await Promise.race([calculate(inputs), failure.promise]);
  } finally {
    signal?.removeEventListener('abort', onAbort);
    calculate[releaseProxy]();
    worker.terminate();
  }
}
