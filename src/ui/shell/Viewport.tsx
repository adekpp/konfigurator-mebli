import { useMemo, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, PartKey } from '@/core/engine/types';
import type { FrontDrawingInput } from '@/drawings/frontView';
import { pl, type ViewModeKey } from '@/i18n/pl';
import { FrontDrawing } from '@/ui/drawings/FrontDrawing';
import { PanelDrawing } from '@/ui/drawings/PanelDrawing';
import { cn } from '@/ui/lib/utils';
import { Viewport3D } from '@/ui/viewport3d/Viewport3D';

const MODES: readonly ViewModeKey[] = ['view3d', 'front', 'interior', 'doors', 'panel'];

const panelNames: Readonly<Record<string, string>> = {
  sideLeft: 'Bok lewy',
  sideRight: 'Bok prawy',
  top: 'Wieniec górny',
  bottom: 'Wieniec dolny',
  plinthFront: 'Cokół przedni',
  plinthRear: 'Listwa tylna',
  back: 'Plecy',
  partition: 'Przegroda',
  fixedShelf: 'Półka stała',
  adjShelf: 'Półka ruchoma',
};

interface ViewportProps {
  readonly mode: ViewModeKey;
  readonly onModeChange: (mode: ViewModeKey) => void;
  readonly design: BuildResult;
  readonly catalog: Catalog;
  readonly partLabels?: Readonly<Record<PartKey, string>>;
}

function drawingInput(design: BuildResult): FrontDrawingInput {
  return {
    panels: design.panels,
    nodes: design.interiors.flatMap(({ nodes }) => nodes),
    rails: design.interiors.flatMap(({ rails }) => rails),
    doors: design.sliding.flatMap(({ leaves, leafY0, leafY1 }) =>
      leaves.map(({ x0, x1, channel }) => ({ x0, x1, y0: leafY0, y1: leafY1, channel })),
    ),
  };
}

export function Viewport({ mode, onModeChange, design, catalog, partLabels }: ViewportProps) {
  const [picked, setPicked] = useState<PartKey | null>(null);
  const selected = design.panels.some(({ key }) => key === picked) ? picked : null;
  const input = useMemo(() => drawingInput(design), [design]);
  const generatedLabels = useMemo(() => {
    const names = new Map(
      design.panels.map((panel, index) => [panel.key, panelNames[panel.role] ?? `Formatka ${index + 1}`]),
    );
    for (const { leaves } of design.sliding) {
      leaves.forEach(({ fillingKey }, index) => {
        if (fillingKey !== undefined) names.set(fillingKey, `Skrzydło ${index + 1}`);
      });
    }
    return names;
  }, [design]);

  function partLabel(key: PartKey) {
    return partLabels?.[key] ?? generatedLabels.get(key) ?? 'Formatka';
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-col">
      <nav className="flex items-center gap-1 overflow-x-auto border-b px-3 py-2" aria-label="Tryb widoku">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === mode}
            onClick={() => onModeChange(m)}
            className={cn(
              'shrink-0 rounded-md px-3 py-1 text-sm transition-colors hover:bg-accent',
              m === mode && 'bg-secondary font-medium',
            )}
          >
            {pl.viewModes[m]}
          </button>
        ))}
      </nav>
      {mode === 'front' && <FrontDrawing input={input} />}
      {mode === 'interior' && <FrontDrawing input={{ panels: input.panels, nodes: input.nodes, rails: input.rails }} />}
      {mode === 'panel' && (
        <PanelDrawing panels={design.panels} selectedKey={selected} onSelect={setPicked} partLabel={partLabel} />
      )}
      {mode === 'doors' && !design.sliding.length && (
        <p className="m-auto p-6 text-center text-muted-foreground text-sm">Brak drzwi przesuwnych do wyświetlenia.</p>
      )}
      {(mode === 'view3d' || (mode === 'doors' && design.sliding.length > 0)) && (
        <Viewport3D
          key={mode}
          result={design}
          catalog={catalog}
          selectedKey={selected}
          onSelect={setPicked}
          partLabel={partLabel}
          initialCamera={mode === 'doors' ? 'front' : 'iso'}
        />
      )}
    </main>
  );
}
