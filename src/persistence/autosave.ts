import { createStore, get, set } from 'idb-keyval';
import { decodeProjectFile, encodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import { version } from '../../package.json';

const database = createStore('konfigurator-mebli', 'projekty');
const AUTOSAVE_KEY = 'autozapis';

export async function loadAutosavedProject(): Promise<Project | undefined> {
  const file = await get<unknown>(AUTOSAVE_KEY, database);
  if (file === undefined) return undefined;
  const decoded = decodeProjectFile(file);
  if (!decoded.ok) throw new Error('Nie można odczytać zapisanego projektu.');
  return decoded.project;
}

export function saveProject(project: Project): Promise<void> {
  return set(AUTOSAVE_KEY, encodeProjectFile(project, version), database);
}
