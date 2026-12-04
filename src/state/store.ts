import { temporal } from 'zundo';
import { immer } from 'zustand/middleware/immer';
import { createStore } from 'zustand/vanilla';
import type { Catalog } from '@/core/catalog/types';
import { applyCommands } from '@/core/edit/apply';
import type { EditCommand, EditRefusal } from '@/core/edit/commands';
import { type BuildResult, build } from '@/core/engine/build';
import type { Project } from '@/core/model/schema';
import type { StepKey, ViewModeKey } from '@/i18n/pl';

export type SaveStatus = 'idle' | 'pending' | 'saved' | 'unavailable';

interface AppState {
  project: Project;
  ui: {
    step: StepKey;
    viewMode: ViewModeKey;
    saveStatus: SaveStatus;
    refusal: EditRefusal | null;
  };
  dispatch: (command: EditCommand) => void;
  dispatchMany: (commands: readonly EditCommand[]) => void;
  replaceProject: (project: Project) => void;
  setStep: (step: StepKey) => void;
  setViewMode: (viewMode: ViewModeKey) => void;
  setSaveStatus: (status: SaveStatus) => void;
}

export function createAppStore(project: Project, saveStatus: SaveStatus = 'idle', catalogVersion?: string) {
  return createStore<AppState>()(
    temporal(
      immer((set, get) => ({
        project,
        ui: { step: 'dimensions', viewMode: 'view3d', saveStatus, refusal: null },
        dispatch: (command) => get().dispatchMany([command]),
        dispatchMany: (commands) => {
          const previous = get().project;
          const result = applyCommands(previous, commands);
          set((state) => {
            if (result.ok) {
              state.project =
                catalogVersion && result.project !== previous && result.project.catalogVersion !== catalogVersion
                  ? { ...result.project, catalogVersion }
                  : result.project;
              state.ui.refusal = null;
            } else {
              state.ui.refusal = result.refusal;
            }
          });
        },
        replaceProject: (nextProject) =>
          set((state) => {
            state.project = nextProject;
            state.ui.refusal = null;
          }),
        setStep: (step) =>
          set((state) => {
            state.ui.step = step;
            state.ui.refusal = null;
          }),
        setViewMode: (viewMode) =>
          set((state) => {
            state.ui.viewMode = viewMode;
          }),
        setSaveStatus: (status) =>
          set((state) => {
            state.ui.saveStatus = status;
          }),
      })),
      {
        limit: 200,
        partialize: ({ project }) => ({ project }),
        equality: (previous, next) => previous.project === next.project,
      },
    ),
  );
}

export type AppStore = ReturnType<typeof createAppStore>;

/** Wynik silnika jest pochodną modelu. Zmiany interfejsu nie uruchamiają obliczeń. */
export function createDesignSelector(catalog: Catalog): (state: AppState) => BuildResult {
  const designs = new WeakMap<Project, BuildResult>();
  return ({ project }) => {
    const existing = designs.get(project);
    if (existing) return existing;
    const design = build(project, catalog);
    designs.set(project, design);
    return design;
  };
}
