import { EPS } from '@/core/numeric/tolerance';
import { cutDimensions } from '@/core/outputs/cutList';
import { diagnostic, type Rule } from '../rule';

/** Warunki hurtowni dotyczą wymiaru cięcia po odjęciu grubości obrzeży. */
export const partProduction: Rule = ({ catalog, project, result }) => {
  const { sheet, trim, minPart } = project.cuttingService;
  return result.panels.flatMap((panel) => {
    const board = catalog.board(panel.boardId);
    if (!board) return [];
    const targets = { parts: [panel.key] };
    const cut = cutDimensions(panel, catalog);
    if (!cut) {
      const missing = Object.values(panel.edges).filter((id) => !catalog.edgeBand(id));
      return [...new Set(missing)].map((id) => diagnostic('catalog.missingEdgeBand', 'error', { id }, targets));
    }

    const problems = [];
    for (const id of new Set(Object.values(panel.edges))) {
      const band = catalog.edgeBand(id);
      if (band && band.w < panel.t - EPS) {
        problems.push(
          diagnostic(
            'material.edgeTooNarrow',
            'error',
            { name: band.name, width: band.w, thickness: panel.t },
            targets,
          ),
        );
      }
    }
    const { cutL, cutW } = cut;
    if (Math.max(cutL, cutW) < minPart.long - EPS || Math.min(cutL, cutW) < minPart.short - EPS) {
      problems.push(diagnostic('part.minSize', 'error', { l: cutL, w: cutW, ...minPart }, targets));
    }
    const maxL = Math.min(sheet.l, board.sheet.l) - 2 * trim;
    const maxW = Math.min(sheet.w, board.sheet.w) - 2 * trim;
    const fits = cutL <= maxL + EPS && cutW <= maxW + EPS;
    const fitsRotated = !(panel.grain ?? board.grain) && cutL <= maxW + EPS && cutW <= maxL + EPS;
    if (!fits && !fitsRotated) {
      const key =
        (panel.role === 'top' || panel.role === 'bottom') && cutL > maxL + EPS ? 'body.maxWidth' : 'part.sheetFit';
      problems.push(diagnostic(key, 'error', { l: cutL, w: cutW, maxL, maxW }, targets));
    }
    return problems;
  });
};
