import type { Catalog } from '@/core/catalog/types';
import type { SlidingFillingPart } from '@/core/engine/types';
import { formatMm } from '@/i18n/pl';

export function SelectedGlazing({ part, catalog }: { part: SlidingFillingPart; catalog: Catalog }) {
  const material = catalog.glass(part.materialId);
  return (
    <section aria-label="Zaznaczona tafla" className="mt-4 grid gap-2 border-t pt-3 text-sm">
      <h3 className="font-semibold">{material?.name ?? part.materialId}</h3>
      <p>{[part.width, part.height, part.thickness].map((n) => formatMm(n)).join(' × ')}</p>
      {material && (
        <p className="text-muted-foreground text-xs">
          {material.edgeFinish} · {material.safety}
        </p>
      )}
    </section>
  );
}
