import type { Catalog } from '@/core/catalog/types';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import type { CutListRow } from '@/core/outputs/types';
import type { NestingPart, NestingResult } from './nester';

interface MaterialSheet {
  readonly boardId: string;
  readonly name: string;
  readonly thickness: number;
  readonly sheetWidth: number;
  readonly sheetHeight: number;
  readonly trim: number;
  readonly kerf: number;
}

export interface MaterialInput extends MaterialSheet {
  readonly parts: NestingPart[];
}

export interface MaterialLayout extends MaterialSheet, NestingResult {
  /** Udział powierzchni zajętej przez formatki w zakupionych arkuszach brutto. */
  readonly utilization: number;
}

/** Zamienia metody katalogu na dane, które można przesłać do workera. */
export function materialInputs(rows: readonly CutListRow[], catalog: Catalog, profile: CuttingServiceProfile) {
  const materials = new Map<string, MaterialInput>();
  for (const row of rows) {
    const key = JSON.stringify([row.boardId, row.tNom]);
    let material = materials.get(key);
    if (!material) {
      const board = catalog.board(row.boardId);
      if (!board) throw new RangeError(`Nieznana płyta: ${row.boardId}`);
      material = {
        boardId: row.boardId,
        name: board.name,
        thickness: row.tNom,
        sheetWidth: Math.min(profile.sheet.l, board.sheet.l),
        sheetHeight: Math.min(profile.sheet.w, board.sheet.w),
        trim: profile.trim,
        kerf: profile.kerf,
        parts: [],
      };
      materials.set(key, material);
    }
    for (const [index, id] of row.partKeys.entries()) {
      material.parts.push({
        id,
        label: row.labels[index] ?? id,
        width: row.cutL,
        height: row.cutW,
        grainLocked: row.grain,
      });
    }
  }
  return [...materials.values()];
}
