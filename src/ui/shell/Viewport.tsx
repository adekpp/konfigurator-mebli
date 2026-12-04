import { useMemo } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { BuildResult, PartKey } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import type { FrontDrawingInput } from '@/drawings/frontView';
import type { Bounds2 } from '@/drawings/ir';
import { pl, type ViewModeKey } from '@/i18n/pl';
import type { ViewFocus } from '@/ui/diagnosticTargets';
import { FrontDrawing } from '@/ui/drawings/FrontDrawing';
import { PanelDrawing } from '@/ui/drawings/PanelDrawing';
import { NestingPreview } from '@/ui/exports/NestingPreview';
import type { NestingViewState } from '@/ui/exports/useNesting';
import { InteriorEditor } from '@/ui/interior/InteriorEditor';
import { cn } from '@/ui/lib/utils';
import type { EditorSelection } from '@/ui/selection';
import { Viewport3D } from '@/ui/viewport3d/Viewport3D';

const MODES: readonly ViewModeKey[] = ['view3d', 'front', 'interior', 'doors', 'panel', 'nesting'];

interface ViewportProps {
  readonly nesting: NestingViewState;
  readonly mode: ViewModeKey;
  readonly onModeChange: (mode: ViewModeKey) => void;
  readonly design: BuildResult;
  readonly catalog: Catalog;
  readonly project: Project;
  readonly selection: EditorSelection | null;
  readonly selectedKey: PartKey | null;
  readonly onSelect: (selection: EditorSelection | null) => void;
  readonly onPick: (key: PartKey | null) => void;
  readonly dispatchMany: (commands: readonly EditCommand[]) => void;
  readonly highlightedNodes: ReadonlySet<string>;
  readonly highlightedParts: ReadonlySet<PartKey>;
  readonly highlightedAreas: readonly Bounds2[];
  readonly focus: ViewFocus | undefined;
  readonly onClearFocus: () => void;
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

export function Viewport({
  nesting,
  mode,
  onModeChange,
  design,
  catalog,
  project,
  selection,
  selectedKey,
  onSelect,
  onPick,
  dispatchMany,
  highlightedNodes,
  highlightedParts,
  highlightedAreas,
  focus,
  onClearFocus,
}: ViewportProps) {
  const input = useMemo(() => drawingInput(design), [design]);
  function partLabel(key: PartKey) {
    return design.partLabels[key] ?? 'Formatka';
  }

  return (
    <main id="project-viewport" className="flex min-h-0 min-w-0 flex-col">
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
      {mode === 'nesting' && <NestingPreview {...nesting} />}
      {mode === 'front' && <FrontDrawing input={input} highlightedAreas={highlightedAreas} />}
      {mode === 'interior' && (
        <InteriorEditor
          design={design}
          project={project}
          catalog={catalog}
          selection={selection}
          onSelect={onSelect}
          dispatchMany={dispatchMany}
          highlightedNodes={highlightedNodes}
          highlightedParts={highlightedParts}
          focus={focus}
          onClearFocus={onClearFocus}
        />
      )}
      {mode === 'panel' && (
        <PanelDrawing
          panels={design.panels}
          selectedKey={selectedKey}
          highlightedParts={highlightedParts}
          onSelect={onPick}
          partLabel={partLabel}
        />
      )}
      {mode === 'doors' && !design.sliding.length && (
        <p className="m-auto p-6 text-center text-muted-foreground text-sm">Brak drzwi przesuwnych do wyświetlenia.</p>
      )}
      {(mode === 'view3d' || (mode === 'doors' && design.sliding.length > 0)) && (
        <Viewport3D
          key={mode}
          result={design}
          catalog={catalog}
          selectedKey={selectedKey}
          onSelect={onPick}
          partLabel={partLabel}
          initialCamera={mode === 'doors' ? 'front' : 'iso'}
          highlightedKeys={[...highlightedParts]}
          focus={focus}
        />
      )}
    </main>
  );
}
