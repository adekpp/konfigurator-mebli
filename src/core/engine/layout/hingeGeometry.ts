import type { Board, Catalog, HingeSystem } from '@/core/catalog/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3 } from '@/core/geometry/vec';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import type { FurnitureUnit, HingedFront } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';
import type { Diagnostic, Opening, Panel } from '../types';
import type { InteriorNode } from './solve';

type Face = 'left' | 'right' | 'bottom' | 'top';
export type Mode = 'full' | 'half' | 'inset';
export const HINGE_ROW_INSET = 100;
const MASS_RESERVE_PERCENT = 10;

export interface HingedDraft {
  front: HingedFront;
  key: string;
  side: 'L' | 'R';
  host: Panel;
  system: HingeSystem;
  board: Board;
  bounds: Box3;
  overlay: number;
  adjustment: number;
  cupB: number;
  variant: Mode;
  massKg: number;
  count: number;
  pullId: string | undefined;
}
const faces: Face[] = ['left', 'right', 'bottom', 'top'];
const axes = { left: 'x', right: 'x', bottom: 'y', top: 'y' } as const;
const vertical = (face: Face) => face === 'left' || face === 'right';
const low = (face: Face) => face === 'left' || face === 'bottom';
const overlap = (amin: number, amax: number, bmin: number, bmax: number) =>
  Math.min(amax, bmax) - Math.max(amin, bmin) > EPS;
export function hingeError(id: string, reason: string, params: Diagnostic['params'] = {}): Diagnostic {
  const key = `hinge.${reason}`;
  return { key, ruleId: key, severity: 'error', params, targets: { nodes: [id] } };
}
type FaceBound = { edge: number; host: Panel | undefined; shared: boolean };

/** Wirtualny podział wyznacza szczelinę pomiędzy frontami, lecz nie podpiera prowadnika. */
function faceBound(
  face: Face,
  opening: Box3,
  otherOpenings: readonly Box3[],
  panels: readonly { panel: Panel; bounds: Box3 }[],
): FaceBound {
  const axis = axes[face];
  const across = vertical(face) ? 'y' : 'x';
  const at = low(face) ? opening.min[axis] : opening.max[axis];
  const found = panels.find(({ panel, bounds }) => {
    const suitable = vertical(face)
      ? ['sideLeft', 'sideRight', 'partition']
      : ['top', 'bottom', 'fixedShelf', 'adjShelf'];
    return (
      suitable.includes(panel.role) &&
      Math.abs((low(face) ? bounds.max[axis] : bounds.min[axis]) - at) < EPS &&
      bounds.min[across] <= opening.min[across] + 1.1 &&
      bounds.max[across] >= opening.max[across] - 1.1
    );
  });
  const otherSide = at + (low(face) ? -1 : 1) * (found?.panel.t ?? 0);
  const shared = otherOpenings.some(
    (b) =>
      Math.abs((low(face) ? b.max[axis] : b.min[axis]) - otherSide) < EPS &&
      overlap(b.min[across], b.max[across], opening.min[across], opening.max[across]),
  );
  const distance = (found?.panel.t ?? 0) * (shared ? 0.5 : 1) - 1.5;
  return { edge: at + (low(face) ? -1 : 1) * distance, host: found?.panel, shared };
}

export function prepareHinged(
  unit: FurnitureUnit,
  nodes: readonly InteriorNode[],
  panels: readonly Panel[],
  opening: Opening,
  prefix: string,
  catalog: Catalog,
  service: CuttingServiceProfile,
  sliding: boolean,
  externalDrawerCells: readonly string[],
) {
  const diagnostics: Diagnostic[] = [];
  const drafts: HingedDraft[] = [];
  const byId = new Map(nodes.map((n) => [n.id, n.bounds]));
  const drawerOpenings = externalDrawerCells.flatMap((id) => {
    const box = byId.get(id);
    return box ? [box] : [];
  });
  const fronts = unit.fronts.flatMap((f) => {
    const box = f.kind === 'hinged' && byId.get(f.covers);
    return f.kind === 'hinged' && box ? [{ front: f, box }] : [];
  });
  const structure = panels.map((panel) => ({ panel, bounds: panelWorldBox(panel.placement, panel) }));
  for (const { front, box } of fronts) {
    const other = fronts.filter((f) => f.front.id !== front.id);
    if (
      sliding ||
      other.some(
        (o) =>
          overlap(o.box.min.x, o.box.max.x, box.min.x, box.max.x) &&
          overlap(o.box.min.y, o.box.max.y, box.min.y, box.max.y),
      )
    ) {
      diagnostics.push(hingeError(front.id, 'overlap'));
      continue;
    }
    const system = catalog.hingeSystem(front.hingeSystemId);
    if (!system) {
      diagnostics.push(hingeError(front.id, 'system'));
      continue;
    }
    const otherOpenings = [...other.filter((o) => o.front.style === 'overlay').map((o) => o.box), ...drawerOpenings];
    const bounds = Object.fromEntries(
      faces.map((face) => [face, faceBound(face, box, otherOpenings, structure)]),
    ) as Record<Face, FaceBound>;
    const inset = front.style === 'inset';
    const left = inset ? box.min.x + 2 : bounds.left.edge;
    const right = inset ? box.max.x - 2 : bounds.right.edge;
    const y = inset ? box.min.y + 2 : bounds.bottom.edge;
    const overlayZ = opening.zFront + 1.5;
    const cap = bounds.top.host;
    const underCap = cap?.role === 'top' && panelWorldBox(cap.placement, cap).max.z > overlayZ + EPS;
    const top = inset
      ? box.max.y - 2
      : underCap
        ? box.max.y - (unit.construction.frontGaps?.outer ?? 2)
        : bounds.top.edge;
    for (let i = 0; i < front.leaves; i++) {
      const side = front.leaves === 2 ? (i === 0 ? 'L' : 'R') : (front.hingeSide ?? 'L');
      const key = `${prefix}/hinged:${front.id}:F${i + 1}`;
      const board = catalog.board(
        unit.overrides?.[key]?.boardId ?? front.boardId ?? unit.materials.fronts ?? unit.materials.carcass,
      );
      if (!board || !['chipboard', 'mdf'].includes(board.kind)) {
        diagnostics.push(hingeError(front.id, 'material'));
        break;
      }
      if (board.tAct < system.minT || board.tAct > system.maxT) {
        diagnostics.push(
          hingeError(front.id, 'material', {
            thickness: board.tAct,
            system: system.name,
            min: system.minT,
            max: system.maxT,
          }),
        );
        break;
      }
      const mount = side === 'L' ? bounds.left : bounds.right;
      const host = mount.host;
      if (!host || panelWorldBox(host.placement, host).max.z < opening.zFront - EPS) {
        diagnostics.push(hingeError(front.id, 'support'));
        break;
      }
      const w = q((right - left - (front.leaves - 1) * 3) / front.leaves, service.precision, 'down');
      const h = q(top - y, service.precision, 'down');
      const x = side === 'L' ? left : right - w;
      const z = inset ? opening.zFront - board.tAct : overlayZ;
      const mode = inset ? 'inset' : mount.shared ? 'half' : 'full';
      const overlay = side === 'L' ? box.min.x - left : right - box.max.x;
      const required = overlay - system.variants[mode].offset;
      const standardB = Math.max(system.minB, Math.min(system.maxB, required));
      const cupB = service.services.cups ? (service.services.cupB ?? standardB) : standardB;
      const adjustment = required - cupB;
      if (cupB < system.minB - EPS || cupB > system.maxB + EPS || Math.abs(adjustment) > system.sideAdjustment + EPS) {
        diagnostics.push(hingeError(front.id, 'overlay', { b: required, scheduled: cupB }));
        break;
      }
      const massKg = (w * h * board.kgM2) / 1e6;
      const designMass = massKg * (1 + MASS_RESERVE_PERCENT / 100);
      const widthLimit = system.extraHingeWidth ?? 600;
      const minHingeSpread = system.minHingeSpread ?? 0;
      const heightRequired = Math.max(w, minHingeSpread) + 2 * HINGE_ROW_INSET;
      const bandsAtHeight = system.bands.filter((b) => b.height >= h);
      const band = bandsAtHeight.find((b) => b.kg >= designMass);
      const enoughHeight = h > w + 2 * HINGE_ROW_INSET && h >= minHingeSpread + 2 * HINGE_ROW_INSET;
      if (w <= 0 || w > widthLimit || !enoughHeight || !band) {
        const pairWidth = q((right - left - 3) / 2, service.precision, 'down');
        const pairMass = (pairWidth * h * board.kgM2 * (1 + MASS_RESERVE_PERCENT / 100)) / 1e6;
        const canNarrowWithPair =
          front.leaves === 1 &&
          pairWidth > 0 &&
          pairWidth <= widthLimit &&
          h > pairWidth + 2 * HINGE_ROW_INSET &&
          h >= minHingeSpread + 2 * HINGE_ROW_INSET &&
          bandsAtHeight.some((b) => b.kg >= pairMass);
        diagnostics.push(
          hingeError(front.id, 'size', {
            width: w,
            height: h,
            system: system.name,
            ...(front.leaves === 2 && { side }),
            ...(canNarrowWithPair && { pairWidth }),
            ...(w > widthLimit && { widthLimit }),
            ...(!enoughHeight && { heightRequired }),
            ...(!bandsAtHeight.length && { heightLimit: Math.max(...system.bands.map((b) => b.height)) }),
            ...(!band &&
              bandsAtHeight.length > 0 && {
                mass: massKg,
                designMass,
                reserve: MASS_RESERVE_PERCENT,
                massLimit: Math.max(...bandsAtHeight.map((b) => b.kg)),
              }),
          }),
        );
        break;
      }
      const pull = front.handleId ? catalog.item(front.handleId) : undefined;
      if (front.handleId && pull?.kind !== 'frontPull') {
        diagnostics.push(hingeError(front.id, 'pull'));
        break;
      }
      drafts.push({
        front,
        key,
        side,
        host,
        system,
        board,
        bounds: { min: { x, y, z }, max: { x: x + w, y: y + h, z: z + board.tAct } },
        overlay,
        adjustment,
        cupB,
        variant: mode,
        massKg,
        count: band.count + Number(w > 600),
        pullId: pull ? pull.id : undefined,
      });
    }
  }
  return { drafts, diagnostics };
}
