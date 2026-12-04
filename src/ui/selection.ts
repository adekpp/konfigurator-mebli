import type { BuildResult, PartKey } from '@/core/engine/types';

export type EditorSelection = { kind: 'part'; key: PartKey } | { kind: 'cell' | 'divider'; id: string };

export function selectedPart(design: BuildResult, selection: EditorSelection | null) {
  if (selection?.kind === 'part') return design.panels.find(({ key }) => key === selection.key);
  if (selection?.kind !== 'divider') return undefined;
  const divider = design.interiors.flatMap(({ dividers }) => dividers).find(({ id }) => id === selection.id);
  return design.panels.find(({ key }) => key === divider?.partKey);
}

export function selectPart(design: BuildResult, key: PartKey | null): EditorSelection | null {
  if (key === null) return null;
  const divider = design.interiors.flatMap(({ dividers }) => dividers).find(({ partKey }) => partKey === key);
  return divider ? { kind: 'divider', id: divider.id } : { kind: 'part', key };
}
