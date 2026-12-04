import { EPS } from '@/core/numeric/tolerance';
import { diagnostic, type Rule } from '../rule';

/** Limit masy systemu. Wliczona jest płyta wypełnienia; masa profili wymaga danych producenta (#43). */
export const leafLimits: Rule = ({ result, catalog }) =>
  result.sliding.flatMap((layout) => {
    const system = catalog.slidingSystem(layout.systemId);
    if (!system) return [];
    const openingWidth = layout.opening.x1 - layout.opening.x0;
    const openingHeight = layout.opening.y1 - layout.opening.y0;
    const diagnostics = [];
    if (
      layout.leafW <= 0 ||
      layout.leafH <= 0 ||
      layout.leafW > openingWidth + EPS ||
      layout.leafH > openingHeight + EPS
    ) {
      diagnostics.push(
        diagnostic(
          'sliding.leafSize',
          'error',
          { width: layout.leafW, height: layout.leafH },
          { nodes: [layout.frontId] },
        ),
      );
    }
    for (const leaf of layout.leaves) {
      const panel = result.panels.find(({ key }) => key === leaf.fillingKey);
      if (!panel) continue;
      const board = catalog.board(panel.boardId);
      if (!board) continue;
      const kg = (panel.l * panel.w * board.kgM2) / 1_000_000;
      if (kg > system.maxLeafKg) {
        diagnostics.push(
          diagnostic('sliding.leafWeight', 'error', { kg, limit: system.maxLeafKg }, { parts: [panel.key] }),
        );
      }
    }
    return diagnostics;
  });
