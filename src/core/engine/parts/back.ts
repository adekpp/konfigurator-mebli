import type { Board } from '@/core/catalog/types';
import { type Vec3, ZERO } from '@/core/geometry/vec';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import { q } from '@/core/numeric/round';
import { approxEq, EPS } from '@/core/numeric/tolerance';
import type { Panel } from '../types';
import { createPanel } from './panel';

export interface BackInput {
  readonly origin?: Vec3;
  readonly prefix: string;
  readonly board: Board;
  readonly width: number;
  readonly height: number;
  readonly baseHeight: number;
  readonly service: Pick<CuttingServiceProfile, 'precision' | 'trim' | 'sheet'>;
  /** Współrzędne X środków przegród podpierających plecy, względem początku bryły. */
  readonly partitionCentres: readonly number[];
}

export type BackResult =
  | { readonly ok: true; readonly panels: readonly Panel[] }
  | { readonly ok: false; readonly reason: 'dimensions' | 'sheet' | 'partition' };

// Przybite plecy są cofnięte o 2 mm od każdej krawędzi. Przy podziale zostaje 1 mm szczeliny od osi przegrody
// z każdej strony. Obie wartości wynikają z konwencji wzorców R1a/R1b.
const INSET = 2;
const SEAM_HALF_GAP = 1;

/** Przybite plecy, w razie potrzeby dzielone na przegrodzie najbliższej środka bryły. */
export function buildBackPanels(input: BackInput): BackResult {
  const { board, width, height, baseHeight, service, partitionCentres, prefix, origin = ZERO } = input;
  const { precision, trim, sheet } = service;
  const startX = INSET;
  const endX = width - INSET;
  const startY = baseHeight + INSET;
  const rawL = height - INSET - startY;
  const rawW = endX - startX;
  if (!Number.isFinite(rawL) || !Number.isFinite(rawW) || rawL <= 0 || rawW <= 0) {
    return { ok: false, reason: 'dimensions' };
  }

  const l = q(rawL, precision, 'down');
  const w = q(rawW, precision, 'down');
  if (l <= 0 || w <= 0) return { ok: false, reason: 'dimensions' };

  // Formatka pleców ma długość pionowo, również wtedy, gdy płyta nie ma słojów.
  const usableL = Math.min(board.sheet.l, sheet.l) - 2 * trim;
  const usableW = Math.min(board.sheet.w, sheet.w) - 2 * trim;
  if (l > usableL + EPS || usableW <= 0) return { ok: false, reason: 'sheet' };

  const panel = (key: string, panelW: number, x: number): Panel =>
    createPanel({
      key,
      role: 'back',
      boardId: board.id,
      l,
      w: panelW,
      t: board.tAct,
      min: { x: origin.x + x, y: origin.y + startY, z: origin.z },
    });
  if (w <= usableW + EPS) return { ok: true, panels: [panel(`${prefix}/back`, w, startX)] };

  const middle = width / 2;
  let hasPartition = false;
  let split: { centre: number; leftW: number; rightW: number; distance: number } | undefined;
  for (const centre of partitionCentres) {
    if (!Number.isFinite(centre) || centre <= startX + SEAM_HALF_GAP || centre >= endX - SEAM_HALF_GAP) continue;
    const leftW = q(centre - SEAM_HALF_GAP - startX, precision, 'down');
    const rightW = q(endX - centre - SEAM_HALF_GAP, precision, 'down');
    if (leftW <= 0 || rightW <= 0) continue;

    hasPartition = true;
    if (leftW > usableW + EPS || rightW > usableW + EPS) continue;
    const distance = Math.abs(centre - middle);
    if (!split || distance < split.distance - EPS || (approxEq(distance, split.distance) && centre < split.centre)) {
      split = { centre, leftW, rightW, distance };
    }
  }
  if (!split) return { ok: false, reason: hasPartition ? 'sheet' : 'partition' };

  return {
    ok: true,
    panels: [
      panel(`${prefix}/back:1`, split.leftW, startX),
      panel(`${prefix}/back:2`, split.rightW, split.centre + SEAM_HALF_GAP),
    ],
  };
}
