import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, Panel } from '@/core/engine/types';
import { formatMm, formatNumber } from '@/i18n/pl';

interface SelectedElementProps {
  readonly panel: Panel;
  readonly design: BuildResult;
  readonly catalog: Catalog;
}

export function SelectedElement({ panel, design, catalog }: SelectedElementProps) {
  return (
    <section aria-label="Zaznaczony element" className="mt-4 grid gap-2 border-t pt-3">
      <h3 className="font-semibold text-sm">{design.partLabels[panel.key] ?? 'Formatka'}</h3>
      <dl className="grid gap-1 text-sm">
        <div>
          <dt className="text-muted-foreground text-xs">Wymiary gotowe</dt>
          <dd className="tabular-nums">{[panel.l, panel.w, panel.t].map((size) => formatMm(size)).join(' × ')}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Płyta</dt>
          <dd>{catalog.board(panel.boardId)?.name ?? panel.boardId}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Otwory</dt>
          <dd>{formatNumber(panel.machining.length)}</dd>
        </div>
      </dl>
    </section>
  );
}
