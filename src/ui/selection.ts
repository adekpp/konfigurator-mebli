import type { BuildResult, PartKey, SlidingFillingPart } from '@/core/engine/types';

export type EditorSelection = { kind: 'part'; key: PartKey } | { kind: 'cell' | 'divider' | 'hingedFront'; id: string };

export function fillingLabel(kind: SlidingFillingPart['kind'], leaf: number, section: number, code?: string) {
  const name = { board: 'Płyta', mirror: 'Lustro', glass: 'Szkło' }[kind];
  return `${name} · skrzydło ${leaf + 1}, wypełnienie ${section + 1}${code ? ` · ${code}` : ''}`;
}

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
