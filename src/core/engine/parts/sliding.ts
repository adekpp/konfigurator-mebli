import { matchesSlidingFillingBoard } from '@/core/catalog/slidingFilling';
import { selectStock } from '@/core/catalog/stock';
import type { Catalog } from '@/core/catalog/types';
import { axisOf, negate, type SignedAxis } from '@/core/geometry/axis6';
import { type Box3, boxFromCorners, type Vec3 } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import type { FurnitureUnit, SlidingFront } from '@/core/model/schema';
import { FOCUS_II_POCKET, geminiMachining } from '@/core/outputs/geminiMachining';
import type { Diagnostic, HardwarePlacement, LinearPart, Opening, Panel, SlidingFrontLayout } from '../types';
import { buildFramedLeaf } from './framedLeaf';
import { createPanel } from './panel';

interface SlidingParts {
  readonly layout?: SlidingFrontLayout;
  readonly panels: readonly Panel[];
  readonly hardware: readonly HardwarePlacement[];
  readonly linear: readonly LinearPart[];
  readonly diagnostics: readonly Diagnostic[];
}

interface SlidingInput {
  readonly prefix: string;
  readonly unit: FurnitureUnit;
  readonly front: SlidingFront;
  readonly tierId: string;
  readonly opening: Opening;
  readonly catalog: Catalog;
  readonly precision: Precision;
}

function problem(front: SlidingFront, key: string, params: Diagnostic['params'] = {}): Diagnostic {
  return { ruleId: key, key, severity: 'error', params, targets: { nodes: [front.id] } };
}

function buildSlidingAtFront({ prefix, unit, front, tierId, opening, catalog, precision }: SlidingInput): SlidingParts {
  const panels: Panel[] = [];
  const hardware: HardwarePlacement[] = [];
  const linear: LinearPart[] = [];
  const diagnostics: Diagnostic[] = [];
  const parts = { panels, hardware, linear, diagnostics };
  const system = catalog.slidingSystem(front.systemId);
  if (!system) {
    diagnostics.push(problem(front, 'sliding.system', { id: front.systemId }));
    return parts;
  }
  if (front.softClose && system.supportsSoftClose === false) {
    diagnostics.push(problem(front, 'sliding.softCloseUnsupported', { id: front.systemId }));
    return parts;
  }
  const s = opening.x1 - opening.x0;
  const h = opening.y1 - opening.y0;
  const geometry = catalog.deriveSlidingSystem(front.systemId, {
    s,
    h,
    n: front.leafCount,
    softClose: front.softClose,
    leaves: front.leaves,
    precision,
  });
  if (!geometry) {
    diagnostics.push(problem(front, 'sliding.geometry', { s, h, id: front.systemId }));
    return parts;
  }
  if (geminiMachining(system.id) === 'focusII') {
    const minWidth = 2 * FOCUS_II_POCKET.axisFromSide + FOCUS_II_POCKET.width;
    const { hole } = FOCUS_II_POCKET;
    const minHeight = hole.centreAboveBottom + hole.diameter / 2;
    if (geometry.filling.w <= minWidth || geometry.filling.h <= minHeight) {
      diagnostics.push(problem(front, 'sliding.pocketsFit', { minWidth, minHeight }));
      return parts;
    }
  }

  const { trackZone } = system;
  if (system.frame && front.softClose) diagnostics.push(problem(front, 'sliding.frameSoftClose'));
  const depth = opening.zFront - opening.zRear;
  if (depth <= geometry.frontClearance) {
    diagnostics.push(problem(front, 'sliding.frontDepth', { depth, required: geometry.frontClearance }));
  }

  const key = `${prefix}/sliding:${front.id}`;
  const channelCount = new Set(geometry.channels).size;
  const laneDepth = trackZone / channelCount;
  const leafY0 = opening.y1 - (geometry.topInset ?? (h - geometry.leafH) / 2) - geometry.leafH;
  const handle = catalog.item(system.handleItemId);
  const handleStock = handle?.kind === 'profile' ? handle.stockLengths : undefined;
  const stockLength = handleStock && selectStock(geometry.leafH, handleStock);
  const rail = geometry.bottomRail;
  const railItem = rail && catalog.item(rail.itemId);
  const railStock =
    rail && railItem?.kind === 'profile' && railItem.stockLengths
      ? selectStock(rail.length, railItem.stockLengths)
      : undefined;
  const leaves = geometry.leaves.map((leaf, index) => {
    const leafNumber = index + 1;
    const fillingKey = `${key}/SK${leafNumber}-WP`;
    // Podgląd wyśrodkowany w torze. Rozstaw kanałów ramy pochodzi z przekroju zakładki.
    const zCentre =
      opening.zFront - trackZone / 2 + (leaf.channel - (channelCount - 1) / 2) * (geometry.channelPitch ?? laneDepth);
    const worldLeaf = {
      ...leaf,
      x0: opening.x0 + leaf.x0,
      x1: opening.x0 + leaf.x1,
      zCentre,
      fillingKey,
      fillings: [],
    };
    if (depth < trackZone) return worldLeaf;

    if (system.frame) {
      const framed = buildFramedLeaf({
        key,
        unit,
        front,
        index,
        system,
        catalog,
        shape: leaf.frame,
        x0: worldLeaf.x0,
        x1: worldLeaf.x1,
        y0: leafY0,
        leafH: geometry.leafH,
        z: zCentre,
      });
      panels.push(...framed.panels);
      hardware.push(...framed.hardware);
      linear.push(...framed.linear);
      diagnostics.push(...framed.diagnostics);
      return {
        ...worldLeaf,
        fillingKey: framed.fillings[0]?.key ?? fillingKey,
        fillings: framed.fillings,
        profiles: framed.profiles,
        ...('fillingMassKg' in framed ? { fillingMassKg: framed.fillingMassKg } : {}),
      };
    }

    const fillings = front.leaves[index]?.fillings ?? [];
    const filling = fillings[0];
    if (
      fillings.length > system.maxFillingsPerLeaf ||
      (filling && filling.kind !== 'board') ||
      system.fillingEdges !== 'none'
    ) {
      diagnostics.push(problem(front, 'sliding.filling', { leaf: leafNumber }));
      return worldLeaf;
    }

    const boardId =
      unit.overrides?.[fillingKey]?.boardId ?? filling?.materialId ?? unit.materials.fronts ?? unit.materials.carcass;
    const board = catalog.board(boardId);
    if (!board || !matchesSlidingFillingBoard(board, geometry.leafT) || board.tAct > laneDepth) {
      diagnostics.push(
        problem(front, 'sliding.fillingBoard', { leaf: leafNumber, id: boardId, thickness: geometry.leafT }),
      );
      return worldLeaf;
    }

    const min = {
      x: worldLeaf.x0 + (geometry.leafW - geometry.filling.w) / 2,
      y: leafY0 + (geometry.leafH - geometry.filling.h) / 2,
      z: zCentre - board.tAct / 2,
    };
    panels.push({
      ...createPanel({
        key: fillingKey,
        role: 'slidingFilling',
        boardId,
        l: geometry.filling.h,
        w: geometry.filling.w,
        t: board.tAct,
        min,
      }),
      fitTolerance: 0.5,
    });
    // S1, s. 2: rączki biegną po obu pionowych krawędziach wypełnienia.
    for (const side of ['L', 'R']) {
      linear.push({
        key: `${key}/SK${leafNumber}-PRF:${side}`,
        itemId: system.handleItemId,
        length: geometry.leafH,
        ...(stockLength === undefined ? {} : { stockLength }),
      });
    }
    if (rail) {
      linear.push({
        key: `${key}/SK${leafNumber}-KD`,
        ...rail,
        ...(railStock === undefined ? {} : { stockLength: railStock }),
      });
    }
    for (const itemId of system.leafItemIds ?? (system.kitItemId ? [system.kitItemId] : [])) {
      hardware.push({
        itemId,
        assembly: { action: 'leaf', parts: [fillingKey] },
        position: { x: (worldLeaf.x0 + worldLeaf.x1) / 2, y: leafY0, z: zCentre },
      });
    }
    const fillingMassKg = (geometry.filling.h * geometry.filling.w * board.kgM2) / 1_000_000;
    return {
      ...worldLeaf,
      fillingMassKg,
      fillings: [
        {
          key: fillingKey,
          kind: 'board' as const,
          materialId: boardId,
          width: geometry.filling.w,
          height: geometry.filling.h,
          thickness: board.tAct,
          bounds: { min, max: { x: min.x + geometry.filling.w, y: min.y + geometry.filling.h, z: min.z + board.tAct } },
        },
      ],
    };
  });

  if (panels.length > 0 && handleStock && stockLength === undefined) {
    diagnostics.push(problem(front, 'sliding.handleStock', { id: system.handleItemId, length: geometry.leafH }));
  }
  if (depth >= trackZone) {
    if (panels.length && rail && railStock === undefined) {
      diagnostics.push(problem(front, 'sliding.railStock', { id: rail.itemId, length: rail.length }));
    }
    for (const track of geometry.tracks) {
      if (track.stockLength === undefined) {
        diagnostics.push(problem(front, 'sliding.trackStock', { id: track.itemId, length: track.length }));
        continue;
      }
      const top = track.position === 'top';
      const trackKey = `${key}/${top ? 'TG' : 'TD'}`;
      linear.push({
        key: trackKey,
        itemId: track.itemId,
        length: track.length,
        stockLength: track.stockLength,
      });
      if (system.trackScrews && track.screws.length === 0) {
        diagnostics.push(problem(front, 'sliding.trackScrews', { id: track.itemId, length: track.length }));
      }
      for (const x of track.screws) {
        if (!track.screwItemId) continue;
        hardware.push({
          itemId: track.screwItemId,
          assembly: { action: 'track', parts: [trackKey] },
          position: { x: opening.x0 + x, y: top ? opening.y1 : opening.y0, z: opening.zFront - trackZone / 2 },
        });
      }
    }
  }

  return {
    ...parts,
    layout: {
      ...geometry,
      partPrefix: key,
      frontId: front.id,
      tierId,
      systemId: system.id,
      opening,
      trackZone,
      leafY0,
      leafY1: leafY0 + geometry.leafH,
      leaves,
      overlapCentres: geometry.overlapCentres.map((centre) => opening.x0 + centre),
    },
  };
}

/** Obie strony używają tych samych wymiarów systemu i lokalnej numeracji od lewej. */
export function buildSlidingFront(input: SlidingInput): SlidingParts {
  const result = buildSlidingAtFront(input);
  if (input.front.side !== 'rear' || !result.layout) return result;

  const { x0, x1, zFront, zRear } = input.opening;
  const turnX = (x: number) => x0 + x1 - x;
  const turnZ = (z: number) => zFront + zRear - z;
  const turn = ({ x, y, z }: Vec3): Vec3 => ({ x: turnX(x), y, z: turnZ(z) });
  const turnBox = ({ min, max }: Box3) => boxFromCorners(turn(min), turn(max));
  const turnAxis = (axis: SignedAxis) => (axisOf(axis) === 'y' ? axis : negate(axis));

  return {
    ...result,
    panels: result.panels.map((panel) => {
      const { origin, axes } = panel.placement;
      return {
        ...panel,
        placement: { origin: turn(origin), axes: { u: turnAxis(axes.u), v: turnAxis(axes.v), n: turnAxis(axes.n) } },
      };
    }),
    hardware: result.hardware.map((piece) => ({ ...piece, position: turn(piece.position) })),
    layout: {
      ...result.layout,
      side: 'rear',
      overlapCentres: result.layout.overlapCentres.map(turnX).sort((a, b) => a - b),
      leaves: result.layout.leaves.map((leaf) => ({
        ...leaf,
        x0: turnX(leaf.x1),
        x1: turnX(leaf.x0),
        zCentre: turnZ(leaf.zCentre),
        fillings: leaf.fillings.map((filling) => ({ ...filling, bounds: turnBox(filling.bounds) })),
        ...(leaf.profiles && {
          profiles: leaf.profiles.map((profile) => ({ ...profile, bounds: turnBox(profile.bounds) })),
        }),
      })),
    },
  };
}
