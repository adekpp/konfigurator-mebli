import type { Project } from '@/core/model/schema';
import { presets } from './presets';
import { type AppStore, createAppStore } from './store';

export async function restoreSession(
  load: () => Promise<Project | undefined>,
): Promise<{ store: AppStore; canAutosave: boolean }> {
  try {
    const saved = await load();
    return { store: createAppStore(saved ?? presets.r1a, saved ? 'saved' : 'idle'), canAutosave: true };
  } catch {
    // Pozostawiamy plik, którego nie udało się odczytać, w bazie.
    return { store: createAppStore(presets.r1a, 'unavailable'), canAutosave: false };
  }
}
