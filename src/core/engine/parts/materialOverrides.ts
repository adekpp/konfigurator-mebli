import type { Catalog } from '@/core/catalog/types';
import type { FurnitureUnit } from '@/core/model/schema';
import { approxEq } from '@/core/numeric/tolerance';
import type { Diagnostic, Panel } from '../types';

/** Formatki korpusu i pleców współdzielą geometrię. Zmiana ich grubości wymaga nowego materiału dla całej roli. */
export function applyMaterialOverrides(
  panels: readonly Panel[],
  unit: FurnitureUnit,
  catalog: Catalog,
  diagnostics: Diagnostic[],
): readonly Panel[] {
  return panels.map((panel) => {
    const override = unit.overrides?.[panel.key];
    if (!override) return panel;
    const configured = override.grain === undefined ? panel : { ...panel, grain: override.grain };
    const boardId = override.boardId;
    // Materiał dzielników i wypełnień jest już uwzględniony przy obliczaniu ich położenia.
    if (!boardId || boardId === panel.boardId || panel.role === 'slidingFilling') return configured;
    const board = catalog.board(boardId);
    if (panel.unbanded && board?.kind !== 'chipboard') {
      const key = 'drawer.metalMaterials';
      diagnostics.push({
        key,
        ruleId: key,
        severity: 'error',
        params: { id: boardId },
        targets: { parts: [panel.key] },
      });
      return configured;
    }
    if (board && approxEq(board.tAct, panel.t)) return { ...configured, boardId };
    const key = board ? 'material.overrideThickness' : 'catalog.missingBoard';
    diagnostics.push({
      key,
      ruleId: key,
      severity: 'error',
      params: board ? { name: board.name, actual: board.tAct, required: panel.t } : { id: boardId },
      targets: { parts: [panel.key] },
    });
    return configured;
  });
}
