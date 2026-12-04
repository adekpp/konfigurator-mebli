import { use, useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { defaultCatalog } from '@/catalog';
import { loadAutosavedProject, saveProject } from '@/persistence/autosave';
import { startAutosave } from '@/state/autosave';
import { presets } from '@/state/presets';
import { restoreSession } from '@/state/session';
import { type AppStore, createDesignSelector } from '@/state/store';
import { ProjectTransfer } from '@/ui/projects/ProjectTransfer';
import { type EditorSelection, selectedPart, selectPart } from '@/ui/selection';
import { InspectorPanel } from '@/ui/shell/InspectorPanel';
import { StatusBar } from '@/ui/shell/StatusBar';
import { StepNav } from '@/ui/shell/StepNav';
import { stepStatuses } from '@/ui/shell/stepStatuses';
import { TopBar } from '@/ui/shell/TopBar';
import { Viewport } from '@/ui/shell/Viewport';

const session = restoreSession(loadAutosavedProject);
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
  const canUndo = useStore(store.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useStore(store.temporal, (state) => state.futureStates.length > 0);
  const { undo, redo } = store.temporal.getState();
  const [picked, setPicked] = useState<{ projectId: string; selection: EditorSelection } | null>(null);
  const selection = picked?.projectId === project.id ? picked.selection : null;
  const panel = selectedPart(design, selection);
  const select = (selection: EditorSelection | null) => setPicked(selection && { projectId: project.id, selection });
  const changeMode = (mode: typeof ui.viewMode) => {
    setViewMode(mode);
    if (mode === 'interior') setStep('interior');
  };

  return (
    <div className="grid min-h-dvh grid-rows-[auto_minmax(0,1fr)_auto] lg:h-dvh">
      <TopBar
        projectName={project.name}
        saveStatus={ui.saveStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => undo()}
        onRedo={() => redo()}
        projectActions={<ProjectTransfer project={project} onOpenCopy={replaceProject} />}
        onExport={() => {
          setStep('export');
          document.getElementById('project-inspector')?.scrollIntoView({ block: 'nearest' });
        }}
      />
      <div className="grid min-h-0 lg:grid-cols-[13rem_minmax(0,1fr)_18rem] xl:grid-cols-[15rem_minmax(0,1fr)_18rem]">
        <StepNav
          current={ui.step}
          statuses={stepStatuses(project, design.diagnostics)}
          onSelect={(step) => {
            setStep(step);
            if (step === 'interior') setViewMode('interior');
          }}
        />
        <Viewport
          key={project.id}
          design={design}
          catalog={defaultCatalog}
          mode={ui.viewMode}
          project={project}
          selection={selection}
          selectedKey={panel?.key ?? null}
          onModeChange={changeMode}
          onSelect={select}
          onPick={(key) => select(selectPart(design, key))}
          dispatchMany={dispatchMany}
        />
        <InspectorPanel
          step={ui.step}
          project={project}
          design={design}
          catalog={defaultCatalog}
          refusal={ui.refusal}
          dispatch={dispatch}
          selection={selection}
          onSelect={select}
          onSelectPreset={(preset) => replaceProject(presets[preset])}
        />
      </div>
      <StatusBar diagnostics={design.diagnostics} />
    </div>
  );
}
