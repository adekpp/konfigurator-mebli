import type { Board } from '@/core/catalog/types';
import { add, type Vec3, ZERO } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';
import type { Opening, Panel } from '../types';
import { createPanel } from './panel';

interface CarcassInput {
  readonly origin?: Vec3;
  readonly prefix: string;
  readonly dims: { readonly w: number; readonly h: number; readonly d: number };
  readonly board: Board;
  readonly backThickness: number;
  readonly rearPlinthInset?: number;
  readonly baseHeight: number;
  readonly baseSetback: number;
  readonly precision: Precision;
}

/** Korpus z wieńcami między bokami. Początek bryły leży w jej lewym dolnym tylnym narożniku. */
export function buildCarcass(
  input: CarcassInput,
): { readonly panels: readonly Panel[]; readonly opening: Opening } | undefined {
  const { prefix, dims, board, backThickness, baseHeight, baseSetback, precision, origin = ZERO } = input;
  const t = board.tAct;
  const rearPlinthInset = input.rearPlinthInset ?? 0;
  const clearW = dims.w - 2 * t;
  const clearH = dims.h - baseHeight - 2 * t;
  const depth = q(dims.d - backThickness, precision, 'down');
  const crownL = q(clearW, precision, 'down');
  const plinthW = q(baseHeight, precision, 'down');
  const z = dims.d - depth;
  if (
    clearH <= 0 ||
    depth <= 0 ||
    crownL <= 0 ||
    (baseHeight > 0 && (plinthW <= 0 || depth - rearPlinthInset - baseSetback - 2 * t < -EPS))
  ) {
    return undefined;
  }

  const x = t + (clearW - crownL) / 2;
  const carcassBoard = { boardId: board.id, t };
  const crown = { ...carcassBoard, l: crownL, w: depth };
  const side = { ...carcassBoard, l: q(dims.h, precision), w: depth };
  const panels = [
    createPanel({ ...side, key: `${prefix}/side:L`, role: 'sideLeft', min: { x: 0, y: 0, z } }),
    createPanel({ ...side, key: `${prefix}/side:R`, role: 'sideRight', min: { x: dims.w - t, y: 0, z } }),
    createPanel({ ...crown, key: `${prefix}/top`, role: 'top', min: { x, y: dims.h - t, z } }),
    createPanel({ ...crown, key: `${prefix}/bottom`, role: 'bottom', min: { x, y: baseHeight, z } }),
  ];
  if (baseHeight > 0) {
    const strip = { ...carcassBoard, l: crownL, w: plinthW };
    const y = baseHeight - plinthW;
    panels.push(
      createPanel({
        ...strip,
        key: `${prefix}/plinth:front`,
        role: 'plinthFront',
        min: { x, y, z: dims.d - baseSetback - t },
      }),
      createPanel({
        ...strip,
        key: `${prefix}/plinth:rear`,
        role: 'plinthRear',
        min: { x, y, z: z + rearPlinthInset },
      }),
    );
  }
  return {
    panels: panels.map((panel) => ({
      ...panel,
      placement: { ...panel.placement, origin: add(origin, panel.placement.origin) },
    })),
    opening: {
      x0: origin.x + t,
      x1: origin.x + dims.w - t,
      y0: origin.y + baseHeight + t,
      y1: origin.y + dims.h - t,
      zRear: origin.z + z,
      zFront: origin.z + dims.d,
    },
  };
}
