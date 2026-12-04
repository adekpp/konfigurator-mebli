import { useEffect, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import type { CutListRow } from '@/core/outputs/types';
import { computeNesting } from '@/export/nestingWorkerClient';
import type { MaterialLayout } from '@/nesting/materials';

interface Calculation {
  readonly rows: readonly CutListRow[];
  readonly profile: CuttingServiceProfile;
  readonly catalog: Catalog;
  readonly attempt: number;
  readonly layouts: readonly MaterialLayout[] | null;
}

/** Jeden wynik dla podglądu i paska stanu. Przy zmianie wymiarów porzucamy poprzednie obliczenie. */
export function useNesting(rows: readonly CutListRow[], catalog: Catalog, profile: CuttingServiceProfile) {
  const [calculation, setCalculation] = useState<Calculation>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!rows.length) return;
    const controller = new AbortController();
    const finish = (layouts: readonly MaterialLayout[] | null) => {
      if (!controller.signal.aborted) setCalculation({ rows, catalog, profile, layouts, attempt });
    };
    const timer = setTimeout(() => {
      void computeNesting(rows, catalog, profile, controller.signal).then(finish, () => finish(null));
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [rows, catalog, profile, attempt]);

  const current =
    calculation?.rows === rows &&
    calculation.catalog === catalog &&
    calculation.profile === profile &&
    calculation.attempt === attempt
      ? calculation.layouts
      : undefined;
  return {
    layouts: rows.length ? current : [],
    retry() {
      setAttempt((n) => n + 1);
    },
  };
}

export type NestingViewState = ReturnType<typeof useNesting>;
