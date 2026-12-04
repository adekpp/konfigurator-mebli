import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, Panel, SlidingFrontLayout } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { buildCutList } from '@/core/outputs/cutList';
import { identifyParts } from '@/core/outputs/labels';
import type { CutListRow } from '@/core/outputs/types';

const FRONT_ROLES = new Set<Panel['role']>(['hingedLeft', 'hingedRight', 'drawerFacade', 'slidingFilling']);

export const GEMINI_MACHINING_NOTICE =
  'Sevroll Gemini 18 wymaga gniazd pod dolne wózki. Lista płyt i karty wierceń nie zawierają frezowania tych gniazd. Ustal z wykonawcą, kto przygotuje je według instrukcji wybranych wózków.';

function isGemini({ systemId }: { systemId: string }) {
  return systemId === 'sevroll-gemini-18' || systemId === 'sevroll-gemini-18-oaza';
}

export function usesGemini(fronts: readonly { systemId: string }[]) {
  return fronts.some(isGemini);
}

function withGeminiNotice(rows: readonly CutListRow[], sliding: readonly SlidingFrontLayout[]): readonly CutListRow[] {
  const keys = new Set(
    sliding.filter(isGemini).flatMap(({ leaves }) => leaves.flatMap(({ fillings }) => fillings.map(({ key }) => key))),
  );
  if (!keys.size) return rows;
  return rows.map((row) => {
    const labels = row.labels.filter((_, index) => keys.has(row.partKeys[index] ?? ''));
    if (!labels.length) return row;
    const note = `Gniazda wózków Gemini 18 do uzgodnienia z wykonawcą (${labels.join(', ')}).`;
    return { ...row, notes: [row.notes, note].filter(Boolean).join(' ') };
  });
}

export function boardOrderRows(
  project: Project,
  design: Pick<BuildResult, 'panels' | 'sliding' | 'cutList'>,
  catalog: Catalog,
): { all: readonly CutListRow[]; carcass: readonly CutListRow[]; fronts: readonly CutListRow[] } {
  const { panels, sliding, cutList } = design;
  const fronts = panels.filter(({ role }) => FRONT_ROLES.has(role));
  if (!fronts.length) return { all: cutList, carcass: cutList, fronts: [] };
  const identities = identifyParts(project, panels, [], sliding);
  return {
    all: withGeminiNotice(cutList, sliding),
    carcass: buildCutList(
      panels.filter(({ role }) => !FRONT_ROLES.has(role)),
      catalog,
      identities,
    ),
    fronts: withGeminiNotice(buildCutList(fronts, catalog, identities), sliding),
  };
}
