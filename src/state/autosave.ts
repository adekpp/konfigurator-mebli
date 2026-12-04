import type { Project } from '@/core/model/schema';
import type { AppStore } from './store';

const AUTOSAVE_DELAY_MS = 1000;

export function startAutosave(store: AppStore, write: (project: Project) => Promise<void>): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latestRevision = 0;
  let active = true;
  let writes = Promise.resolve();

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.project === previous.project) return;
    if (timer !== undefined) clearTimeout(timer);
    const revision = ++latestRevision;
    state.setSaveStatus('pending');
    timer = setTimeout(() => {
      timer = undefined;
      // Starszy zapis może nadal trwać. W bazie zmiany muszą znaleźć się w kolejności ich wprowadzania.
      writes = writes.then(async () => {
        if (!active || revision !== latestRevision) return;
        try {
          await write(state.project);
          if (active && revision === latestRevision) store.getState().setSaveStatus('saved');
        } catch {
          if (active && revision === latestRevision) store.getState().setSaveStatus('unavailable');
        }
      });
    }, AUTOSAVE_DELAY_MS);
  });

  return () => {
    active = false;
    unsubscribe();
    if (timer !== undefined) clearTimeout(timer);
  };
}
