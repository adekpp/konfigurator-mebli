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
    if (system.maxDocumentedLeaves !== undefined && layout.n > system.maxDocumentedLeaves) {
      diagnostics.push(
        diagnostic(
          'sliding.leafCount',
          'error',
          { count: layout.n, limit: system.maxDocumentedLeaves },
          { nodes: [layout.frontId] },
        ),
      );
    }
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
    for (const { fillingKey, fillingMassKg: kg } of layout.leaves) {
      if (fillingKey !== undefined && kg !== undefined && kg > system.maxLeafKg) {
        diagnostics.push(
          diagnostic('sliding.leafWeight', 'error', { kg, limit: system.maxLeafKg }, { parts: [fillingKey] }),
        );
      }
    }
    return diagnostics;
  });
