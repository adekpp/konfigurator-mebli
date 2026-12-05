import { use, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { defaultCatalog } from '@/catalog';
import type { EditCommand } from '@/core/edit/commands';
import type { Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { activeDiagnostics } from '@/core/validation/acceptance';
import { loadAutosavedProject, saveProject } from '@/persistence/autosave';
import { startAutosave } from '@/state/autosave';
import { presets } from '@/state/presets';
import { restoreSession } from '@/state/session';
import { type AppStore, createDesignSelector } from '@/state/store';
import { diagnosticTargets, type ViewFocus } from '@/ui/diagnosticTargets';
import { useNesting } from '@/ui/exports/useNesting';
import { editorModules } from '@/ui/modules';
import { ProjectTransfer } from '@/ui/projects/ProjectTransfer';
import { type EditorSelection, selectedPart, selectPart } from '@/ui/selection';
import { InspectorPanel } from '@/ui/shell/InspectorPanel';
import { StatusBar } from '@/ui/shell/StatusBar';
import { StepNav } from '@/ui/shell/StepNav';
import { stepStatuses } from '@/ui/shell/stepStatuses';
import { TopBar } from '@/ui/shell/TopBar';
import { Viewport } from '@/ui/shell/Viewport';

const session = restoreSession(loadAutosavedProject, defaultCatalog.version);
const selectDesign = createDesignSelector(defaultCatalog);

export function App() {
  const { store, canAutosave } = use(session);
  useEffect(() => {
    if (canAutosave) return startAutosave(store, saveProject);
  }, [store, canAutosave]);

  return <Editor store={store} />;
}

function Editor({ store }: { store: AppStore }) {
  const { project, ui, dispatch, dispatchMany, replaceProject, setStep, setViewMode } = useStore(store);
  const design = useStore(store, selectDesign);
  const nesting = useNesting(design.cutList, defaultCatalog, project.cuttingService);
  const canUndo = useStore(store.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useStore(store.temporal, (state) => state.futureStates.length > 0);
  const { undo, redo } = store.temporal.getState();
  const [picked, setPicked] = useState<{ projectId: string; selection: EditorSelection } | null>(null);
  const [hovered, setHovered] = useState<{ project: Project; issue: Diagnostic } | null>(null);
  const [shown, setShown] = useState<{ project: Project; issue: Diagnostic; focus: ViewFocus } | null>(null);
  const focusId = useRef(0);
  const [pickedTier, setPickedTier] = useState<{ projectId: string; tierId: string } | null>(null);
  const modules = useMemo(() => editorModules(project), [project]);
  const activeModule =
    modules.find(({ tier }) => pickedTier?.projectId === project.id && pickedTier.tierId === tier.id) ?? modules[0];
  const selection = picked?.projectId === project.id ? picked.selection : null;
  const currentStep = ui.step === 'niche' && !activeModule?.unit.niche ? 'dimensions' : ui.step;
  const panel = selectedPart(design, selection);
  const focus = shown?.project === project ? shown : null;
  const issue = ui.step === 'summary' && hovered?.project === project ? hovered.issue : (focus?.issue ?? null);
  const highlight = useMemo(() => diagnosticTargets(project, design, issue), [project, design, issue]);
  const active = activeDiagnostics(project, design.diagnostics);
  function chooseTier(tierId: string) {
    setPickedTier({ projectId: project.id, tierId });
    setPicked(null);
    setShown(null);
  }
  function edit(command: EditCommand) {
    dispatch(command);
    if (command.type === 'setNiche' && !store.getState().ui.refusal) {
      setStep('niche');
      setViewMode('front');
    }
    if (command.type === 'removeTier') {
      if (!store.getState().ui.refusal && activeModule?.tier.id === command.tierId) {
        const index = activeModule.body.tiers.findIndex((t) => t.id === command.tierId);
        const below = activeModule.body.tiers[index - 1];
        if (below) chooseTier(below.id);
      }
      return;
    }
    if (command.type !== 'addBody' && command.type !== 'addTier' && command.type !== 'addTopTier') return;
    const updated = store.getState();
    if (updated.ui.refusal) return;
    const unit = updated.project.units.find(({ id }) => id === command.unitId);
    const tier =
      command.type === 'addBody'
        ? unit?.bodies.at(-1)?.tiers[0]
        : unit?.bodies.find(({ id }) => id === command.bodyId)?.tiers.at(-1);
    if (tier) chooseTier(tier.id);
  }
  function select(selection: EditorSelection | null) {
    setPicked(selection && { projectId: project.id, selection });
    if (!selection) return;
    const tierId =
      selection.kind === 'part'
        ? design.modules.find(({ partPrefix }) => selection.key.startsWith(`${partPrefix}/`))?.tierId
        : design.interiors.find(({ nodes, dividers }) =>
            (selection.kind === 'divider' ? dividers : nodes).some(({ id }) => id === selection.id),
          )?.tierId;
    if (tierId) setPickedTier({ projectId: project.id, tierId });
  }
  const changeMode = (mode: typeof ui.viewMode) => {
    setShown(null);
    setViewMode(mode);
    if (mode === 'interior') setStep('interior');
  };
  function goToStep(step: typeof ui.step) {
    setStep(step);
    if (step === 'interior') setViewMode('interior');
    if (step === 'materials' || step === 'dimensions' || step === 'slidingDoors') setViewMode('view3d');
    if (step === 'niche') setViewMode('front');
    if (step === 'export') setViewMode('nesting');
  }
  function showInspector() {
    const inspector = document.getElementById('project-inspector');
    inspector?.scrollTo({ top: 0 });
    const mobile = window.matchMedia('(width < 64rem)').matches;
    inspector?.scrollIntoView({ block: mobile ? 'start' : 'nearest' });
    if (mobile) inspector?.focus({ preventScroll: true });
  }
  function openInspector(step: typeof ui.step) {
    goToStep(step);
    requestAnimationFrame(showInspector);
  }
  function showDiagnostic(issue: Diagnostic) {
    const target = diagnosticTargets(project, design, issue);
    const editingFront = target.selection?.kind === 'hingedFront';
    if (!target.bounds && !editingFront) return;
    if (target.bounds) {
      focusId.current += 1;
      setShown({
        project,
        issue,
        focus: { id: focusId.current, bounds: target.bounds, ...(target.tierId && { tierId: target.tierId }) },
      });
    }
    select(target.selection);
    if (editingFront) {
      goToStep('interior');
      return;
    }
    setViewMode(target.mode);
    document.getElementById('project-viewport')?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] lg:h-dvh">
      <TopBar
        projectName={project.name}
        saveStatus={ui.saveStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => undo()}
        onRedo={() => redo()}
        projectActions={<ProjectTransfer project={project} onOpenCopy={replaceProject} />}
        onExport={() => openInspector('export')}
      />
      <div className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[12.5rem_minmax(0,1fr)_clamp(21rem,27vw,25rem)]">
        <StepNav
          builtIn={activeModule?.unit.type === 'builtIn'}
          current={currentStep}
          statuses={stepStatuses(project, active)}
          onSelect={openInspector}
        />
        <Viewport
          nesting={nesting}
          key={project.id}
          design={design}
          catalog={defaultCatalog}
          mode={ui.viewMode}
          project={project}
          activeModule={activeModule}
          modules={modules}
          onChooseTier={chooseTier}
          selection={selection}
          selectedKey={selection?.kind === 'part' ? selection.key : (panel?.key ?? null)}
          onModeChange={changeMode}
          onShowInspector={showInspector}
          onSelect={select}
          onPick={(key) => select(selectPart(design, key))}
          dispatchMany={dispatchMany}
          highlightedNodes={highlight.nodes}
          highlightedParts={highlight.parts}
          highlightedAreas={highlight.areas}
          focus={focus?.focus}
          onClearFocus={() => setShown(null)}
        />
        <InspectorPanel
          step={currentStep}
          activeModule={activeModule}
          layouts={nesting.layouts}
          project={project}
          design={design}
          catalog={defaultCatalog}
          refusal={ui.refusal}
          dispatch={edit}
          dispatchMany={dispatchMany}
          onHighlightDiagnostic={(issue) => setHovered(issue && { project, issue })}
          onShowDiagnostic={showDiagnostic}
          onEditMaterial={() => openInspector('materials')}
          onGoToStep={openInspector}
          onShowPreview={() => {
            const viewport = document.getElementById('project-viewport');
            viewport?.scrollIntoView({ block: 'start' });
            viewport?.focus({ preventScroll: true });
          }}
          panel={panel}
          selection={selection}
          onSelect={select}
          onSelectPreset={(preset) => {
            replaceProject(presets[preset]);
            if (preset === 'r4') {
              setStep('niche');
              setViewMode('front');
            }
          }}
        />
      </div>
      <StatusBar layouts={nesting.layouts} diagnostics={active} onDiagnostics={() => openInspector('summary')} />
    </div>
  );
}
