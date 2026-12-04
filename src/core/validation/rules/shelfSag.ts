import { diagnostic, type Rule } from '../rule';

// Obciążenie od ubrań 0,5 kg/dm², granica ugięcia 0,5% i współczynnik pełzania 1,5.
// Research 02 §6 i docs/fixtures/README.md. Wynik dla płyty 18 mm, E=1600, to około 740,4 mm.
const PRESSURE = (0.5 * 9.81) / 10_000;
const CREEP = 1.5;

export const shelfSag: Rule = ({ result, catalog }) =>
  result.panels.flatMap((panel) => {
    if (panel.role !== 'fixedShelf' && panel.role !== 'adjShelf') return [];
    const elasticity = catalog.board(panel.boardId)?.E;
    if (elasticity === undefined) return [];
    const spanLimit = Math.cbrt((0.032 * elasticity * panel.t ** 3) / (PRESSURE * CREEP));
    if (panel.l <= spanLimit) return [];
    return [
      diagnostic(
        'shelf.sag',
        panel.l > 900 ? 'error' : 'warning',
        { span: panel.l, limit: spanLimit },
        { parts: [panel.key] },
      ),
    ];
  });
