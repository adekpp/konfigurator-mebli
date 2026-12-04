import { useId } from 'react';
import type { Panel, PartKey } from '@/core/engine/types';
import { formatMm } from '@/i18n/pl';

interface PanelDrawingProps {
  readonly panels: readonly Panel[];
  readonly selectedKey: PartKey | null;
  readonly highlightedParts?: ReadonlySet<PartKey>;
  readonly onSelect: (key: PartKey) => void;
  readonly partLabel: (key: PartKey) => string;
}

export function PanelDrawing({ panels, selectedKey, highlightedParts, onSelect, partLabel }: PanelDrawingProps) {
  const selectId = useId();
  const panel = panels.find(({ key }) => key === selectedKey) ?? panels[0];
  if (!panel) {
    return <p className="m-auto p-6 text-center text-muted-foreground text-sm">Brak formatki do wyświetlenia.</p>;
  }
  const { l, w, t } = panel;
  const margin = Math.max(l, w) * 0.06;
  const highlighted = highlightedParts?.has(panel.key) ?? false;
  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Widok formatki">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-2">
          <label htmlFor={selectId} className="text-sm">
            Wybrana formatka
          </label>
          <select
            id={selectId}
            className="h-8 max-w-48 rounded-md border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
            value={panel.key}
            onChange={(event) => onSelect(event.target.value)}
          >
            {panels.map(({ key }) => (
              <option key={key} value={key}>
                {partLabel(key)}
              </option>
            ))}
          </select>
        </div>
        <p className="text-muted-foreground text-xs">Lico A · Wymiary gotowe</p>
      </div>
      <div className="flex min-h-48 flex-1 items-center justify-center overflow-hidden p-4 sm:p-6">
        <svg
          className="h-full max-h-[58dvh] w-full max-w-[48rem]"
          role="img"
          aria-label="Obrys formatki"
          viewBox={`${-margin} ${-margin} ${l + 2 * margin} ${w + 2 * margin}`}
        >
          <rect
            x={0}
            y={0}
            width={l}
            height={w}
            className="fill-secondary stroke-foreground/80 data-[highlighted=true]:stroke-[#9a5522]"
            data-highlighted={highlighted}
            strokeWidth={highlighted ? 4 : 2}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 border-t px-3 py-3 text-sm">
        <div>
          <dt className="text-muted-foreground text-xs">Długość</dt>
          <dd className="tabular-nums">{formatMm(l)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Szerokość</dt>
          <dd className="tabular-nums">{formatMm(w)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Grubość</dt>
          <dd className="tabular-nums">{formatMm(t)}</dd>
        </div>
      </dl>
    </section>
  );
}
