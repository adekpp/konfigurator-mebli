import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, Panel, PanelGroove } from '@/core/engine/types';
import { type Axis6, negate, type SignedAxis } from '@/core/geometry/axis6';
import type { PanelEdge, PanelSize } from '@/core/geometry/panelFrame';
import { FOCUS_II_WORKSHOP_NOTE, geminiMachiningByPanel } from '@/core/outputs/geminiMachining';
import { PANEL_NAMES } from '@/core/outputs/labels';
import { type DrillingFace, drillingFaces, operationKey } from './drillingFaces';

export type { DrillingFace, DrillingHole, DrillingSeries } from './drillingFaces';

export interface DrillingPattern extends PanelSize {
  id: string;
  labels: string[];
  faces: DrillingFace[];
}

export interface DrillingCard {
  key: string;
  label: string;
  name: string;
  materialId: string;
  materialName: string;
  grain: boolean;
  grooves?: readonly PanelGroove[];
  workshopNote?: string;
  reference: string;
  edges: Record<PanelEdge, { id: string; name: string } | null>;
  pattern: DrillingPattern;
}

export interface DrillingDocuments {
  projectName: string;
  cards: DrillingCard[];
  patterns: DrillingPattern[];
  warnings: string[];
}

const DIRECTIONS: Readonly<Record<SignedAxis, string>> = {
  '+x': 'po prawej',
  '-x': 'po lewej',
  '+y': 'u góry',
  '-y': 'u dołu',
  '+z': 'z przodu',
  '-z': 'z tyłu',
};

function mountedReference({ u, v, n }: Axis6): string {
  return `Po montażu D1 jest ${DIRECTIONS[negate(v)]}, S1 ${DIRECTIONS[negate(u)]}, a lico A ${DIRECTIONS[n]} (patrząc na mebel od przodu).`;
}

function cardEdges(panel: Panel, catalog: Catalog): DrillingCard['edges'] {
  function edge(side: PanelEdge) {
    const id = panel.edges[side];
    return id ? { id, name: catalog.edgeBand(id)?.name ?? id } : null;
  }
  // Faktyczne krawędzie formatki. Lista produkcyjna dla hurtowni może normalizować równoważne lica.
  return { D1: edge('D1'), D2: edge('D2'), S1: edge('S1'), S2: edge('S2') };
}

function drillingWarnings(build: BuildResult, catalog: Catalog, cards: readonly DrillingCard[]): string[] {
  const sections = new Set<string>();
  const materials = new Set<string>();
  for (const card of cards) {
    for (const face of card.pattern.faces) {
      if (face.holes.length) materials.add(card.materialId);
      for (const hole of face.holes) {
        if (hole.purpose === 'confirmat' || hole.purpose.startsWith('cam') || hole.purpose === 'woodDowel')
          sections.add('connectors');
        if (hole.purpose === 'shelfPin') sections.add('shelfPins');
      }
    }
  }
  const warnings = new Set<string>();
  for (const diagnostic of build.diagnostics) {
    if (diagnostic.key !== 'catalog.unverified' || typeof diagnostic.params.id !== 'string') continue;
    const match = catalog.find(diagnostic.params.id);
    if (match && (sections.has(match.section) || materials.has(match.entry.id))) {
      warnings.add(`${match.entry.name} — ${match.entry.remarks ?? 'potwierdź dane u producenta.'}`);
    }
  }
  return [...warnings];
}

/** Jeden egzemplarz = jedna karta. Wspólny szablon zachowuje wymiary, strony wejścia i położenie otworów. */
export function drillingDocuments(
  build: BuildResult,
  catalog: Catalog,
  projectName = '',
  partKey?: string,
): DrillingDocuments {
  const cards: DrillingCard[] = [];
  const patterns = new Map<string, DrillingPattern>();
  const ids = new Map<string, string>();
  const geminiMachining = geminiMachiningByPanel(build.sliding);
  for (const panel of build.panels) {
    const { l, w, t } = panel;
    const label = build.partLabels[panel.key] ?? panel.key;
    // Kolejność obróbek, rola, dekor i pozycja w bryle nie zmieniają fizycznego wzoru szablonu.
    // Nie obracamy ani nie odbijamy współrzędnych jednej formatki w celu dopasowania drugiej.
    const key = JSON.stringify([l, w, t, panel.machining.map((hole) => JSON.stringify(operationKey(hole))).sort()]);
    // Osobno drukowana karta ma ten sam kod wzoru, co w komplecie dla całego projektu.
    const id = ids.get(key) ?? `W${ids.size + 1}`;
    ids.set(key, id);
    if (partKey !== undefined && panel.key !== partKey) continue;
    let pattern = patterns.get(key);
    if (!pattern) {
      pattern = { id, l, w, t, labels: [], faces: drillingFaces(panel, panel.machining) };
      patterns.set(key, pattern);
    }
    pattern.labels.push(label);
    const board = catalog.board(panel.boardId);
    const machiningVariant = geminiMachining.get(panel.key);
    cards.push({
      key: panel.key,
      label,
      name: PANEL_NAMES[panel.role],
      materialId: panel.boardId,
      materialName: board?.name ?? panel.boardId,
      reference: mountedReference(panel.placement.axes),
      grain: panel.grain ?? board?.grain ?? false,
      edges: cardEdges(panel, catalog),
      ...(panel.grooves && { grooves: panel.grooves }),
      ...(machiningVariant && {
        workshopNote:
          machiningVariant === 'focusII'
            ? FOCUS_II_WORKSHOP_NOTE
            : 'Zlecenie podaje wymiary płyty. Gniazda pod dolne wózki przygotuj według instrukcji Gemini 18.',
      }),
      pattern,
    });
  }
  return { projectName, cards, patterns: [...patterns.values()], warnings: drillingWarnings(build, catalog, cards) };
}
