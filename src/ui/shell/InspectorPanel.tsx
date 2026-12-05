import { ArrowRight, Eye } from 'lucide-react';
import { lazy, Suspense } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand, EditRefusal } from '@/core/edit/commands';
import type { BuildResult } from '@/core/engine/build';
import type { Diagnostic, Panel } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { diagnosticCopy } from '@/i18n/diagnostics';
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

const NEXT_STEP: Partial<Record<StepKey, { step: StepKey; label: string }>> = {
  niche: { step: 'dimensions', label: 'Dopasuj korpus' },
  dimensions: { step: 'interior', label: 'Urządź wnętrze' },
  interior: { step: 'materials', label: 'Wybierz wygląd' },
  slidingDoors: { step: 'materials', label: 'Wybierz wygląd' },
  materials: { step: 'summary', label: 'Sprawdź projekt' },
  summary: { step: 'export', label: 'Przejdź do zamówienia' },
};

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
  onShowPreview?: () => void;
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
  onShowPreview,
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
  const interiorBounds = design.interiors.find(({ tierId }) => tierId === activeModule?.tier.id)?.nodes[0]?.bounds;
  const preset = (Object.keys(presets) as PresetKey[]).find((key) => presets[key].id === project.id) ?? '';
  const orderBlocked = design.diagnostics.some((issue) => issue.severity === 'error');
  const hasSliding = project.units.some(({ fronts }) => fronts.some(({ kind }) => kind === 'sliding'));
  const next = (step === 'summary' ? !orderBlocked : Boolean(unit)) ? NEXT_STEP[step] : undefined;
  const focusMaterial = step === 'materials' && Boolean(panel || glass);
  const selectedDetails = (
    <>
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
    </>
  );
  const slidingDocuments = (
    <Suspense
      fallback={
        <p role="status" className="text-muted-foreground text-sm">
          Wczytywanie dokumentów drzwi…
        </p>
      }
    >
      <SlidingDoorExport project={project} design={design} catalog={catalog} />
    </Suspense>
  );
  return (
    <aside
      id="project-inspector"
      aria-label={pl.shell.inspectorHeading}
      tabIndex={-1}
      className="min-h-0 min-w-0 border-t bg-card p-4 sm:p-5 lg:overflow-y-auto lg:border-t-0 lg:border-l"
    >
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="font-semibold text-xl leading-tight tracking-tight">
            {step === 'export' ? 'Zamówienie i montaż' : pl.steps[step]}
          </h2>
          {next &&
            activeModule &&
            step !== 'summary' &&
            (project.units.length > 1 || activeModule.code !== unit?.code) && (
              <p className="text-muted-foreground text-sm">
                Edytujesz <span className="font-medium text-foreground">{activeModule.code}</span>
              </p>
            )}
        </div>
        {onShowPreview && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="lg:hidden"
            aria-controls="project-viewport"
            onClick={onShowPreview}
          >
            <Eye aria-hidden="true" />
            Podgląd
          </Button>
        )}
      </header>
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
          {(unit?.type === 'wardrobe' || unit?.type === 'builtIn') && (
            <Button
              type="button"
              variant="outline"
              className="justify-self-start"
              onClick={() => onGoToStep('slidingDoors')}
            >
              Ustaw drzwi przesuwne
            </Button>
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
              layouts={design.sliding.filter(
                ({ tierId }) =>
                  tierId === (activeModule.unit.type === 'builtIn' ? activeModule.unit.id : activeModule.tier.id),
              )}
              usableDepth={interiorBounds && interiorBounds.max.z - interiorBounds.min.z}
            />
          </Suspense>
        ) : (
          <p className="text-muted-foreground text-sm">{pl.configuration.choosePresetHint}</p>
        ))}
      {step === 'summary' && (
        <div className="grid gap-3 text-sm">
          <p>{countOf(design.panels.length, pl.units.panels)}</p>
          <DiagnosticsPanel
            project={project}
            diagnostics={design.diagnostics}
            showLabel={(issue) => {
              const target = diagnosticTargets(project, design, issue);
              if (target.selection?.kind === 'hingedFront') return diagnosticCopy.openHingedFront;
              return target.bounds ? diagnosticCopy.show : undefined;
            }}
            onHighlight={onHighlightDiagnostic}
            onShow={onShowDiagnostic}
            dispatchMany={dispatchMany}
          />
        </div>
      )}
      {step === 'hardware' && (
        <HardwareList bom={design.bom} catalog={catalog} diagnostics={design.diagnostics} showItems />
      )}
      {step === 'slidingDoors' && <div className="mt-6 border-t pt-4">{slidingDocuments}</div>}
      {step === 'export' && (
        <div className="grid gap-6">
          {orderBlocked && (
            <div className="grid gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
              <p className="font-medium text-sm">Najpierw popraw projekt</p>
              <p className="text-muted-foreground text-xs">
                Otwórz listę problemów, aby zobaczyć potrzebne zmiany i dostępne poprawki.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => onGoToStep('summary')}>
                Zobacz, co poprawić
              </Button>
            </div>
          )}
          <Suspense
            fallback={
              <p role="status" className="text-muted-foreground text-sm">
                Wczytywanie paczki projektu…
              </p>
            }
          >
            <ProjectPackageExport project={project} design={design} catalog={catalog} layouts={layouts} />
          </Suspense>
          <details className="rounded-lg border">
            <summary className="cursor-pointer rounded-lg p-3 font-medium text-sm focus-visible:outline-2">
              Ustawienia hurtowni
            </summary>
            <div className="border-t p-3">
              <CuttingServiceForm profile={project.cuttingService} catalog={catalog} onApply={dispatch} />
            </div>
          </details>
          <section aria-labelledby="individual-files-heading" className="grid gap-4">
            <h3 id="individual-files-heading" className="font-semibold text-base">
              Pojedyncze pliki
            </h3>
            <CutListExport design={design} project={project} catalog={catalog} />
            <div className="border-t pt-4">
              <HardwareList bom={design.bom} catalog={catalog} diagnostics={design.diagnostics} showItems={false} />
            </div>
            {hasSliding && <div className="border-t pt-4">{slidingDocuments}</div>}
            <div className="border-t pt-4">
              <DrillingExport design={design} catalog={catalog} projectName={project.name} />
            </div>
          </section>
        </div>
      )}
      {step === 'materials' &&
        (materialUnit ? (
          <>
            {focusMaterial && (
              <>
                <div className="mb-4 grid gap-3 border-b pb-4">{selectedDetails}</div>
                <h3 className="mb-3 font-semibold text-base">Materiały według elementu</h3>
              </>
            )}
            <MaterialsForm unit={materialUnit} catalog={catalog} dispatch={dispatch} />
          </>
        ) : (
          <p className="text-muted-foreground text-sm">{pl.configuration.choosePresetHint}</p>
        ))}
      {!focusMaterial && selectedDetails}
      {refusal && (
        <p className="mt-4 text-destructive text-sm" role="alert">
          {editRefusalMessage(refusal)}
        </p>
      )}
      {next && (
        <div className="-mx-4 -mb-4 mt-5 border-t bg-card px-4 py-3 sm:-mx-5 sm:-mb-5 sm:px-5 lg:sticky lg:-bottom-5 lg:z-10">
          <Button
            type="button"
            className="min-h-10 w-full justify-between"
            aria-label={`Dalej. ${next.label}`}
            onClick={() => onGoToStep(next.step)}
          >
            {next.label}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </aside>
  );
}
