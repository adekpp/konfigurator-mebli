import { SlidersHorizontal } from 'lucide-react';
import { useMemo } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { BuildResult, PartKey } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import type { Bounds2 } from '@/drawings/ir';
import { formatNumber, pl, type ViewModeKey } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import type { ViewFocus } from '@/ui/diagnosticTargets';
import { FrontDrawing } from '@/ui/drawings/FrontDrawing';
import { frontDrawingInput } from '@/ui/drawings/frontDrawingInput';
import { PanelDrawing } from '@/ui/drawings/PanelDrawing';
import { NestingPreview } from '@/ui/exports/NestingPreview';
import type { NestingViewState } from '@/ui/exports/useNesting';
import { fieldClass } from '@/ui/forms/NumberField';
import { InteriorEditor } from '@/ui/interior/InteriorEditor';
import { cn } from '@/ui/lib/utils';
import type { EditorModule } from '@/ui/modules';
import type { EditorSelection } from '@/ui/selection';
import { Viewport3D } from '@/ui/viewport3d/Viewport3D';

const MODES: readonly ViewModeKey[] = ['view3d', 'front', 'interior', 'doors', 'panel', 'nesting'];

interface ViewportProps {
  readonly nesting: NestingViewState;
  readonly mode: ViewModeKey;
  readonly onModeChange: (mode: ViewModeKey) => void;
  readonly onShowInspector: () => void;
  readonly design: BuildResult;
  readonly catalog: Catalog;
  readonly project: Project;
  readonly activeModule: EditorModule | undefined;
  readonly modules: readonly EditorModule[];
  readonly onChooseTier: (tierId: string) => void;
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

export function Viewport({
  nesting,
  mode,
  onModeChange,
  onShowInspector,
  design,
  catalog,
  project,
  activeModule,
  modules,
  onChooseTier,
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
  const unit = activeModule?.unit;
  const input = useMemo(() => frontDrawingInput(design, unit), [design, unit]);
  const visibleModel = useMemo(() => {
    if (project.units.length <= 1 || !unit) return design;
    const prefix = `${unit.id}/`;
    return {
      panels: design.panels.filter(({ key }) => key.startsWith(prefix)),
      ...(design.niches && { niches: design.niches.filter((n) => n.unitId === unit.id) }),
      sliding: design.sliding.filter(({ partPrefix }) => partPrefix.startsWith(prefix)),
      linear: design.linear.filter(({ key }) => key.startsWith(prefix)),
      interiors: design.interiors.filter(({ unitId }) => unitId === unit.id),
      hardware: design.hardware.filter(({ assembly }) => assembly.parts.some((key) => key.startsWith(prefix))),
    };
  }, [design, unit, project.units.length]);
  function partLabel(key: PartKey) {
    return design.partLabels[key] ?? 'Formatka';
  }

  return (
    <main id="project-viewport" tabIndex={-1} className="flex min-h-0 min-w-0 flex-col bg-workspace">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b bg-card px-2.5 py-1.5 sm:px-4">
        <nav className="flex min-w-0 flex-wrap items-center gap-x-0.5 gap-y-1" aria-label="Tryb widoku">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === mode}
              onClick={() => onModeChange(m)}
              className={cn(
                'min-h-8 shrink-0 rounded-md px-2.5 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
                m === mode ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground',
              )}
            >
              {pl.viewModes[m]}
            </button>
          ))}
        </nav>
        <Button type="button" variant="outline" size="sm" className="ms-auto lg:hidden" onClick={onShowInspector}>
          <SlidersHorizontal aria-hidden="true" />
          Ustawienia
        </Button>
        {mode === 'view3d' && unit && (
          <span
            className="hidden shrink-0 text-muted-foreground text-xs tabular-nums xl:inline"
            title="Szerokość × wysokość × głębokość"
          >
            {[unit.dims.w, unit.dims.h, unit.dims.d].map((value) => formatNumber(value)).join(' × ')} mm
          </span>
        )}
      </div>
      {modules.length > 1 && activeModule && (
        <label className="flex flex-wrap items-center gap-2 border-b bg-card px-4 py-2 text-sm">
          Edytowany korpus
          <select
            className={`${fieldClass} max-w-56`}
            value={activeModule.tier.id}
            onChange={(event) => onChooseTier(event.currentTarget.value)}
          >
            {modules.map(({ tier, code, body }) => (
              <option key={tier.id} value={tier.id}>
                {code} · {tier.id === body.tiers[0]?.id ? 'korpus dolny' : 'nadstawka'}
              </option>
            ))}
          </select>
        </label>
      )}
      {mode === 'nesting' && <NestingPreview {...nesting} />}
      {mode === 'front' && (
        <FrontDrawing
          activeTier={activeModule?.tier.id}
          onChooseTier={onChooseTier}
          input={input}
          highlightedAreas={highlightedAreas}
          selectedKey={selectedKey}
          onPick={onPick}
        />
      )}
      {mode === 'interior' && (
        <InteriorEditor
          modules={modules}
          activeModule={activeModule}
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
      {mode === 'doors' && !visibleModel.sliding.length && (
        <p className="m-auto p-6 text-center text-muted-foreground text-sm">Brak drzwi przesuwnych do wyświetlenia.</p>
      )}
      {(mode === 'view3d' || (mode === 'doors' && visibleModel.sliding.length > 0)) && (
        <Viewport3D
          key={mode}
          result={visibleModel}
          activeModuleBounds={
            input.modules && input.modules.length > 1
              ? design.modules.find((m) => m.tierId === activeModule?.tier.id)?.bounds
              : undefined
          }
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
