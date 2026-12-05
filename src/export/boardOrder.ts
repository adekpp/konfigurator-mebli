import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, Panel, SlidingFrontLayout } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { buildCutList } from '@/core/outputs/cutList';
import { FOCUS_II_WORKSHOP_NOTE, geminiMachining, geminiMachiningByPanel } from '@/core/outputs/geminiMachining';
import { identifyParts } from '@/core/outputs/labels';
import type { CutListRow } from '@/core/outputs/types';

const FRONT_ROLES = new Set<Panel['role']>(['hingedLeft', 'hingedRight', 'drawerFacade', 'slidingFilling']);

const GEMINI_MACHINING_NOTICE =
  'Sevroll Gemini 18 wymaga gniazd pod dolne wózki. Lista płyt i karty wierceń nie zawierają frezowania tych gniazd. Ustal z wykonawcą, kto przygotuje je według instrukcji wybranych wózków.';

export function geminiMachiningNotices(fronts: readonly { systemId: string }[]): string[] {
  const variants = new Set(fronts.map(({ systemId }) => geminiMachining(systemId)));
  return [
    ...(variants.has('legacy') ? [GEMINI_MACHINING_NOTICE] : []),
    ...(variants.has('focusII')
      ? [
          `${FOCUS_II_WORKSHOP_NOTE} Ustal przed zamówieniem, kto wykona frezowanie. Szablony 1:1 z aplikacji służą do pozostałych wierceń.`,
        ]
      : []),
  ];
}

function withGeminiNotice(rows: readonly CutListRow[], sliding: readonly SlidingFrontLayout[]): readonly CutListRow[] {
  const machining = geminiMachiningByPanel(sliding);
  if (!machining.size) return rows;
  return rows.map((row) => {
    const legacy = row.labels.filter((_, index) => machining.get(row.partKeys[index] ?? '') === 'legacy');
    const focus = row.labels.filter((_, index) => machining.get(row.partKeys[index] ?? '') === 'focusII');
    if (legacy.length || focus.length) {
      return {
        ...row,
        notes: [
          row.notes,
          legacy.length && `Gniazda wózków Gemini 18 do uzgodnienia z wykonawcą (${legacy.join(', ')}).`,
          focus.length && `${focus.join(', ')}. ${FOCUS_II_WORKSHOP_NOTE}`,
        ]
          .filter(Boolean)
          .join(' '),
      };
    }
    return row;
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
