import { matchesSlidingFillingBoard } from '@/core/catalog/slidingFilling';
import { selectStock } from '@/core/catalog/stock';
import type { Catalog, FramedLeaf, SlidingDoorSystemData } from '@/core/catalog/types';
import type { Box3 } from '@/core/geometry/vec';
import type { FurnitureUnit, SlidingFront } from '@/core/model/schema';
import { slidingFillingKey } from '@/core/model/slidingFillingKey';
import type {
  Diagnostic,
  HardwarePlacement,
  LinearPart,
  Panel,
  SlidingFillingPart,
  SlidingFrameProfile,
} from '../types';
import { createPanel } from './panel';

interface Input {
  key: string;
  unit: FurnitureUnit;
  front: SlidingFront;
  index: number;
  system: SlidingDoorSystemData;
  catalog: Catalog;
  shape: FramedLeaf | undefined;
  x0: number;
  x1: number;
  y0: number;
  leafH: number;
  z: number;
}

export function buildFramedLeaf({ key, unit, front, index, system, catalog, shape, x0, x1, y0, leafH, z }: Input) {
  const panels: Panel[] = [],
    hardware: HardwarePlacement[] = [],
    linear: LinearPart[] = [],
    diagnostics: Diagnostic[] = [];
  const fillings: SlidingFillingPart[] = [],
    profiles: SlidingFrameProfile[] = [];
  const result = { panels, hardware, linear, diagnostics, fillings, profiles };
  const number = index + 1;
  const prefix = `${key}/SK${number}`;
  const data = front.leaves[index]?.fillings ?? [];
  function report(code: string, params: Diagnostic['params'] = {}) {
    diagnostics.push({
      ruleId: code,
      key: code,
      severity: 'error',
      params: { leaf: number, ...params },
      targets: { nodes: [front.id] },
    });
  }
  if (!shape || !system.frame || data.length > system.maxFillingsPerLeaf) {
    report('sliding.frameHeights');
    return result;
  }
  const cx = (x0 + x1) / 2;
  function box(x: number, y: number, frontZ: number, w: number, h: number, t: number): Box3 {
    return { min: { x, y, z: frontZ - t }, max: { x: x + w, y: y + h, z: frontZ } };
  }
  let fillingMassKg = 0;
  for (const [i, section] of shape.sections.entries()) {
    const stored = data[i];
    const kind = stored?.kind ?? 'board';
    const partKey = slidingFillingKey(`${prefix}-WP`, data, i);
    const materialId =
      kind === 'board'
        ? (unit.overrides?.[partKey]?.boardId ?? stored?.materialId ?? unit.materials.fronts ?? unit.materials.carcass)
        : (stored?.materialId ?? catalog.data.glass.find((entry) => entry.kind === kind)?.id ?? '');
    const board = kind === 'board' ? catalog.board(materialId) : undefined;
    const glass = kind === 'board' ? undefined : catalog.glass(materialId);
    if (
      kind === 'board'
        ? !board ||
          !system.boardThicknesses?.some((t) => matchesSlidingFillingBoard(board, t)) ||
          board.tAct > shape.railDepth
        : !glass || glass.kind !== kind || glass.t !== system.glassT
    ) {
      report('sliding.frameMaterial', { id: materialId, section: i + 1 });
      continue;
    }
    const thickness = board?.tAct ?? glass?.t;
    if (!thickness) continue;
    const bounds = box(
      cx - section.width / 2,
      y0 + section.y,
      z + system.fillingT / 2,
      section.width,
      section.height,
      thickness,
    );
    fillings.push({ key: partKey, kind, materialId, width: section.width, height: section.height, thickness, bounds });
    fillingMassKg += (section.width * section.height * (board?.kgM2 ?? glass?.kgM2 ?? 0)) / 1_000_000;
    if (board)
      panels.push({
        ...createPanel({
          key: partKey,
          role: 'slidingFilling',
          boardId: board.id,
          l: section.height,
          w: section.width,
          t: thickness,
          min: bounds.min,
        }),
        fitTolerance: 0.5,
      });
    if (kind !== 'board' || board?.tNom === 16)
      hardware.push({
        itemId: kind === 'board' ? system.frame.boardWedgeItemId : system.frame.glassWedgeItemId,
        position: bounds.min,
        assembly: { action: 'leaf', parts: [partKey] },
      });
  }
  if (diagnostics.length) {
    // Wadliwy segment unieważnia całe skrzydło, w tym obróbkę pozostałych segmentów i zakupy.
    return { ...result, panels: [], hardware: [], fillings: [] };
  }
  function profile(suffix: string, role: SlidingFrameProfile['role'], itemId: string, length: number, bounds: Box3) {
    const partKey = `${prefix}-${suffix}`;
    const item = catalog.item(itemId);
    const stockLength =
      item?.kind === 'profile' && item.stockLengths ? selectStock(length, item.stockLengths) : undefined;
    if (!stockLength) report('sliding.railStock', { id: itemId, length });
    linear.push({ key: partKey, itemId, length, ...(stockLength ? { stockLength } : {}) });
    profiles.push({ key: partKey, role, bounds });
  }
  const { handleWidth, handleDepth, railDepth, railLength, railHeight, dividerHeight } = shape;
  for (const [side, x] of [
    ['L', x0],
    ['R', x1 - handleWidth],
  ] as const) {
    profile(
      `PRF:${side}`,
      'handle',
      system.handleItemId,
      leafH,
      box(x, y0, z + handleDepth / 2, handleWidth, leafH, handleDepth),
    );
  }
  const start = cx - railLength / 2;
  for (const [suffix, role, y] of [
    ['RD', 'bottomRail', y0],
    ['RG', 'topRail', y0 + leafH - railHeight],
  ] as const) {
    profile(
      suffix,
      role,
      system.frame.horizontalItemId,
      railLength,
      box(start, y, z + railDepth / 2, railLength, railHeight, railDepth),
    );
  }
  for (const [i, y] of shape.dividerCentres.entries()) {
    profile(
      `L${i + 1}`,
      'divider',
      system.frame.dividerItemId,
      railLength,
      box(start, y0 + y - dividerHeight / 2, z + railDepth / 2, railLength, dividerHeight, railDepth),
    );
  }
  const representative = fillings[0];
  if (representative && system.kitItemId)
    hardware.push({
      itemId: system.kitItemId,
      position: { x: cx, y: y0, z },
      assembly: { action: 'leaf', parts: [representative.key] },
    });
  return { ...result, fillingMassKg };
}
