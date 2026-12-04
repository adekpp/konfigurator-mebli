import { use, useEffect } from 'react';
import { useStore } from 'zustand';
import { defaultCatalog } from '@/catalog';
import { loadAutosavedProject, saveProject } from '@/persistence/autosave';
import { startAutosave } from '@/state/autosave';
import { presets } from '@/state/presets';
import { restoreSession } from '@/state/session';
import { type AppStore, createDesignSelector } from '@/state/store';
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
  const { project, ui, dispatch, replaceProject, setStep, setViewMode } = useStore(store);
  const design = useStore(store, selectDesign);
  const canUndo = useStore(store.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useStore(store.temporal, (state) => state.futureStates.length > 0);
  const { undo, redo } = store.temporal.getState();

  return (
    <div className="grid min-h-dvh grid-rows-[auto_minmax(0,1fr)_auto] lg:h-dvh">
      <TopBar
        projectName={project.name}
        saveStatus={ui.saveStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => undo()}
        onRedo={() => redo()}
        onExport={() => {
          setStep('export');
          document.getElementById('project-inspector')?.scrollIntoView({ block: 'nearest' });
        }}
      />
      <div className="grid min-h-0 lg:grid-cols-[13rem_minmax(0,1fr)_18rem] xl:grid-cols-[15rem_minmax(0,1fr)_18rem]">
        <StepNav current={ui.step} statuses={stepStatuses(project, design.diagnostics)} onSelect={setStep} />
        <Viewport
          key={project.id}
          design={design}
          catalog={defaultCatalog}
          mode={ui.viewMode}
          onModeChange={setViewMode}
        />
        <InspectorPanel
          step={ui.step}
          project={project}
          design={design}
          catalog={defaultCatalog}
          refusal={ui.refusal}
          dispatch={dispatch}
          onSelectPreset={(preset) => replaceProject(presets[preset])}
        />
      </div>
      <StatusBar diagnostics={design.diagnostics} />
    </div>
  );
}
