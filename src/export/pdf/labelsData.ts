import type { Catalog } from '@/core/catalog/types';
import type { Panel } from '@/core/engine/types';
import { PANEL_EDGES, type PanelEdge } from '@/core/geometry/panelFrame';
import { PANEL_NAMES } from '@/core/outputs/labels';
import type { CutListRow } from '@/core/outputs/types';

export interface PanelLabel extends Pick<CutListRow, 'l' | 'w' | 'cutL' | 'cutW' | 'grain' | 'notes'> {
  readonly label: string;
  readonly name: string;
  readonly material: string;
  readonly bands: readonly string[];
}

/** Lista hurtowni może grupować lustrzane boki. Na etykiecie krawędzie pochodzą z ramy konkretnej formatki. */
export function panelLabels(rows: readonly CutListRow[], panels: readonly Panel[], catalog: Catalog): PanelLabel[] {
  const byKey = new Map(panels.map((panel) => [panel.key, panel]));
  return rows.flatMap((row) =>
    row.partKeys.map((key, index) => {
      const panel = byKey.get(key);
      if (!panel) throw new Error(`Brak formatki ${key} na liście elementów projektu.`);
      const bandEdges = new Map<string, PanelEdge[]>();
      for (const edge of PANEL_EDGES) {
        const band = panel.edges[edge];
        if (band) {
          const edges = bandEdges.get(band) ?? [];
          edges.push(edge);
          bandEdges.set(band, edges);
        }
      }
      return {
        label: row.labels[index] ?? key,
        name: PANEL_NAMES[panel.role],
        material: catalog.board(row.boardId)?.name ?? row.boardId,
        l: row.l,
        w: row.w,
        cutL: row.cutL,
        cutW: row.cutW,
        grain: row.grain,
        notes: row.notes,
        bands: Array.from(
          bandEdges,
          ([band, edges]) => `${edges.join(', ')} — ${catalog.edgeBand(band)?.name ?? band}`,
        ),
      };
    }),
  );
}
