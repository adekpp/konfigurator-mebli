import { lazy, Suspense } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand, EditRefusal } from '@/core/edit/commands';
import type { BuildResult } from '@/core/engine/build';
import type { Diagnostic, Panel } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { countOf, editRefusalMessage, pl, type StepKey } from '@/i18n/pl';
import type { MaterialLayout } from '@/nesting/materials';
import { type PresetKey, presets } from '@/state/presets';
import { Button } from '@/ui/components/ui/button';
import { DiagnosticsPanel } from '@/ui/diagnostics/DiagnosticsPanel';
import { SelectedElement } from '@/ui/diagnostics/SelectedElement';
import { SelectedGlazing } from '@/ui/diagnostics/SelectedGlazing';
import { diagnosticTargets } from '@/ui/diagnosticTargets';
import { CutListExport } from '@/ui/exports/CutListExport';
import { DrillingExport } from '@/ui/exports/DrillingExport';
import { HardwareList } from '@/ui/exports/HardwareList';
import { CuttingServiceForm } from '@/ui/forms/CuttingServiceForm';
import { DimensionsForm } from '@/ui/forms/DimensionsForm';
import { MaterialsForm, PanelMaterialForm } from '@/ui/forms/MaterialsForm';
import { ModulesForm } from '@/ui/forms/ModulesForm';
import { fieldClass } from '@/ui/forms/NumberField';

const NicheForm = lazy(() => import('@/ui/forms/NicheForm'));

import { InteriorActions } from '@/ui/interior/InteriorActions';
import type { EditorModule } from '@/ui/modules';
import type { EditorSelection } from '@/ui/selection';

const SlidingDoorExport = lazy(() => import('@/ui/exports/SlidingDoorExport'));
const SlidingDoorsForm = lazy(() => import('@/ui/forms/SlidingDoorsForm'));
const ProjectPackageExport = lazy(() => import('@/ui/exports/ProjectPackageExport'));

interface InspectorPanelProps {
  step: StepKey;
  activeModule: EditorModule | undefined;
  project: Project;
  design: BuildResult;
  catalog: Catalog;
  layouts: readonly MaterialLayout[] | null | undefined;
  refusal: EditRefusal | null;
  dispatch: (command: EditCommand) => void;
  dispatchMany: (commands: readonly EditCommand[]) => void;
  onHighlightDiagnostic: (diagnostic: Diagnostic | null) => void;
  onShowDiagnostic: (diagnostic: Diagnostic) => void;
  onEditMaterial: () => void;
  onGoToStep: (step: StepKey) => void;
  panel: Panel | undefined;
  selection: EditorSelection | null;
  onSelect: (selection: EditorSelection | null) => void;
  onSelectPreset: (preset: PresetKey) => void;
}

export function InspectorPanel({
  step,
  activeModule,
  project,
  design,
  catalog,
  layouts,
  refusal,
  dispatch,
  dispatchMany,
  onHighlightDiagnostic,
  onShowDiagnostic,
  onEditMaterial,
  onGoToStep,
  panel,
  selection,
  onSelect,
  onSelectPreset,
}: InspectorPanelProps) {
  const unit = activeModule?.unit;
  const panelUnit = panel && project.units.find(({ id }) => panel.key.startsWith(`${id}/`));
  const glass =
    selection?.kind === 'part' && !panel
      ? design.sliding
          .flatMap((f) => f.leaves.flatMap((l) => l.fillings))
          .find((f) => f.key === selection.key && f.kind !== 'board')
      : undefined;
  const materialUnit = panelUnit ?? unit;
  const preset = (Object.keys(presets) as PresetKey[]).find((key) => presets[key].id === project.id) ?? '';
  const orderBlocked = design.diagnostics.some((issue) => issue.severity === 'error');
  return (
    <aside
      id="project-inspector"
      aria-label={pl.shell.inspectorHeading}
      className="min-h-0 min-w-0 border-t bg-card p-4 lg:overflow-y-auto lg:border-t-0 lg:border-l"
    >
      <h2 className="mb-4 font-semibold text-base tracking-tight">
        {step === 'export' ? 'Zamówienie i montaż' : pl.steps[step]}
      </h2>
      {step === 'niche' && unit?.niche && (
        <Suspense fallback={<p>Wczytywanie pomiarów…</p>}>
          <NicheForm
            value={unit.niche}
            layout={design.niches?.find((n) => n.unitId === unit.id)}
            onChange={(niche) => dispatch({ type: 'setNiche', unitId: unit.id, niche })}
          />
        </Suspense>
      )}
      {step === 'dimensions' && (
        <div className="grid gap-5">
          <label className="grid gap-1 font-medium text-sm">
            {unit?.type === 'wardrobe' || unit?.type === 'builtIn' ? pl.configuration.preset : 'Wzorzec mebla'}
            <select
              className={fieldClass}
              value={preset}
              onChange={(event) => {
                const value = event.currentTarget.value;
                const chosen = (Object.keys(presets) as PresetKey[]).find((key) => key === value);
                if (chosen) onSelectPreset(chosen);
              }}
            >
              {!preset && <option value="">{pl.configuration.choosePreset}</option>}
              {Object.entries(presets).map(([key, p]) => (
                <option key={key} value={key}>
                  {Object.hasOwn(pl.configuration.presets, key)
                    ? pl.configuration.presets[key as keyof typeof pl.configuration.presets]
                    : p.name}
                </option>
              ))}
            </select>
          </label>
          {unit && (
            <DimensionsForm
              key={project.id + unit.id}
              unit={unit}
              catalog={catalog}
              ceilingH={project.room?.ceilingH ?? null}
              assemblyIssue={design.assemblyPlan.blockers.find((b) => b.unitId === unit.id)}
              dispatch={dispatch}
            >
              {activeModule && (
                <ModulesForm
                  key={activeModule.tier.id}
                  active={activeModule}
                  design={design}
                  precision={project.cuttingService.precision}
                  dispatch={dispatch}
                />
              )}
            </DimensionsForm>
          )}
          {unit && (
            <Button className="w-full" type="button" onClick={() => onGoToStep('interior')}>
              Urządź wnętrze
            </Button>
          )}
        </div>
      )}
      {step === 'interior' && (
        <div className="grid gap-4">
          <InteriorActions
            project={project}
            design={design}
            catalog={catalog}
            selection={selection}
            dispatch={dispatch}
            onSelect={onSelect}
          />
          {unit && (
            <div className="grid gap-2">
              {(unit.type === 'wardrobe' || unit.type === 'builtIn') && (
                <Button type="button" variant="outline" onClick={() => onGoToStep('slidingDoors')}>
                  Ustaw drzwi przesuwne
                </Button>
              )}
              <Button type="button" onClick={() => onGoToStep('materials')}>
                Wybierz wygląd
              </Button>
            </div>
          )}
        </div>
      )}
      {step === 'slidingDoors' &&
        (activeModule ? (
          <Suspense
            fallback={
              <p role="status" className="text-muted-foreground text-sm">
                Wczytywanie edytora drzwi…
              </p>
            }
          >
            <SlidingDoorsForm
              key={activeModule.tier.id}
              unit={activeModule.unit}
              tierId={activeModule.tier.id}
              catalog={catalog}
              dispatch={dispatch}
              layout={design.sliding.find(
                ({ tierId }) =>
                  tierId === (activeModule.unit.type === 'builtIn' ? activeModule.unit.id : activeModule.tier.id),
              )}
            />
          </Suspense>
        ) : (
          <p className="text-muted-foreground text-sm">{pl.configuration.choosePresetHint}</p>
        ))}
      {step === 'slidingDoors' && unit && (
        <Button className="mt-4 w-full" type="button" onClick={() => onGoToStep('materials')}>
          Wybierz wygląd
        </Button>
      )}
      {step === 'summary' && (
        <div className="grid gap-3 text-sm">
          <p>{countOf(design.panels.length, pl.units.panels)}</p>
          <DiagnosticsPanel
            project={project}
            diagnostics={design.diagnostics}
            canShow={(issue) => Boolean(diagnosticTargets(design, issue).bounds)}
            onHighlight={onHighlightDiagnostic}
            onShow={onShowDiagnostic}
            dispatchMany={dispatchMany}
          />
          {!orderBlocked && (
            <Button type="button" onClick={() => onGoToStep('export')}>
              Przejdź do zamówienia
            </Button>
          )}
        </div>
      )}
      {(step === 'export' || step === 'hardware' || step === 'slidingDoors') && (
        <div className="grid gap-5">
          {step === 'export' && orderBlocked && (
            <div className="grid gap-2 rounded-md border bg-muted/45 p-3">
              <p className="font-medium text-sm">Najpierw popraw projekt</p>
              <p className="text-muted-foreground text-xs">
                Otwórz listę problemów, aby zobaczyć potrzebne zmiany i dostępne poprawki.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => onGoToStep('summary')}>
                Zobacz, co poprawić
              </Button>
            </div>
          )}
          {step === 'export' && (
            <Suspense
              fallback={
                <p role="status" className="text-muted-foreground text-sm">
                  Wczytywanie paczki projektu…
                </p>
              }
            >
              <ProjectPackageExport project={project} design={design} catalog={catalog} layouts={layouts} />
            </Suspense>
          )}
          {step === 'export' && <CutListExport design={design} project={project} catalog={catalog} />}
          {step !== 'slidingDoors' && (
            <HardwareList
              bom={design.bom}
              catalog={catalog}
              diagnostics={design.diagnostics}
              showItems={step === 'hardware'}
            />
          )}
          {step !== 'hardware' && (
            <div className={step === 'slidingDoors' ? 'mt-4 border-t pt-4' : undefined}>
              <Suspense
                fallback={
                  <p role="status" className="text-muted-foreground text-sm">
                    Wczytywanie dokumentów drzwi…
                  </p>
                }
              >
                <SlidingDoorExport project={project} design={design} catalog={catalog} />
              </Suspense>
            </div>
          )}
          {step === 'export' && <DrillingExport design={design} catalog={catalog} projectName={project.name} />}
          {step === 'export' && (
            <details className="rounded-md border">
              <summary className="cursor-pointer rounded-md p-3 font-medium text-sm focus-visible:outline-2">
                Ustawienia hurtowni
              </summary>
              <div className="border-t p-3">
                <CuttingServiceForm profile={project.cuttingService} catalog={catalog} onApply={dispatch} />
              </div>
            </details>
          )}
        </div>
      )}
      {step === 'materials' &&
        (materialUnit ? (
          <div className="grid gap-4">
            <MaterialsForm unit={materialUnit} catalog={catalog} dispatch={dispatch} />
            <Button type="button" onClick={() => onGoToStep('summary')}>
              Sprawdź projekt
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">{pl.configuration.choosePresetHint}</p>
        ))}
      {panel && <SelectedElement panel={panel} design={design} catalog={catalog} />}
      {glass && <SelectedGlazing part={glass} catalog={catalog} />}
      {panel &&
        panelUnit &&
        (step === 'materials' ? (
          <PanelMaterialForm panel={panel} unit={panelUnit} catalog={catalog} dispatch={dispatch} />
        ) : (
          <Button type="button" className="mt-2" size="sm" variant="outline" onClick={onEditMaterial}>
            Edytuj materiał i słoje
          </Button>
        ))}
      {refusal && (
        <p className="mt-4 text-destructive text-sm" role="alert">
          {editRefusalMessage(refusal)}
        </p>
      )}
    </aside>
  );
}
