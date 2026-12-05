import type { Board, Catalog } from '@/core/catalog/types';
import type { Box3 } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import type { Divider, FurnitureUnit, LayoutNode } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';
import { createPanel } from '../parts/panel';
import type { Diagnostic, HardwarePlacement, LinearPart, Opening, Panel, PartKey } from '../types';
import { type SplitAxisSpan, solveSplitAxis } from './axis';
import { type InteriorRail, solveRails } from './rail';

export type { InteriorRail } from './rail';

type SplitAxis = 'x' | 'y';
type PhysicalDivider = Exclude<Divider['kind'], 'virtual'>;

export interface InteriorNode {
  readonly id: string;
  readonly parentId?: string;
  readonly kind: LayoutNode['kind'];
  readonly axis?: SplitAxis;
  readonly bounds: Box3;
}

export interface InteriorDivider {
  readonly id: string;
  readonly nodeId: string;
  readonly axis: SplitAxis;
  readonly kind: Divider['kind'];
  /** Obszar dzielnika w podziale. Dokładna bryła formatki wynika z `partKey`. */
  readonly bounds: Box3;
  readonly partKey?: PartKey;
}

interface InteriorInput {
  readonly prefix: string;
  readonly unit: FurnitureUnit;
  readonly root: LayoutNode;
  readonly opening: Opening;
  readonly catalog: Catalog;
  readonly precision: Precision;
  /** Głębokość strefy torów wraz z luzem z przodu korpusu. */
  readonly frontClearance?: number;
  /** Środki zakładek we współrzędnych X korpusu, od lewej. */
  readonly overlapCentres?: readonly number[];
}

export interface InteriorResult {
  readonly panels: readonly Panel[];
  readonly hardware: readonly HardwarePlacement[];
  readonly linear: readonly LinearPart[];
  readonly diagnostics: readonly Diagnostic[];
  readonly nodes: readonly InteriorNode[];
  readonly dividers: readonly InteriorDivider[];
  readonly rails: readonly InteriorRail[];
  /** Środki fizycznych przegród głównego podziału, na których mogą się oprzeć dzielone plecy. */
  readonly partitionCentres: readonly number[];
}

function boxAlong(bounds: Box3, axis: SplitAxis, { start, end }: SplitAxisSpan): Box3 {
  return { min: { ...bounds.min, [axis]: start }, max: { ...bounds.max, [axis]: end } };
}

function dividerPanel(
  key: PartKey,
  kind: PhysicalDivider,
  board: Board,
  bounds: Box3,
  setback: number,
  precision: Precision,
): Panel | undefined {
  const { min, max } = bounds;
  // Konwencje wzorców R1a/R1b: ruchoma półka ma po 1 mm luzu przy bokach i 2 mm przy plecach.
  const adjClearance = kind === 'adjShelf' ? 2 : 0;
  const isPartition = kind === 'partition';
  const panelFront = max.z - setback;
  const l = q(isPartition ? max.y - min.y : max.x - min.x - adjClearance, precision, 'down');
  const w = q(panelFront - min.z - adjClearance, precision, 'down');
  if (l <= 0 || w <= 0) return undefined;
  return createPanel({
    key,
    role: kind,
    boardId: board.id,
    l,
    w,
    t: board.tAct,
    min: {
      x: isPartition ? min.x : (min.x + max.x - l) / 2,
      y: min.y,
      z: kind === 'adjShelf' ? panelFront - w : min.z,
    },
  });
}

/** Rozwiązuje drzewo w świetle korpusu, po uwzględnieniu zakładek i strefy frontu. */
export function solveInterior(input: InteriorInput): InteriorResult {
  const { prefix, unit, root, opening, catalog, precision, frontClearance = 0, overlapCentres = [] } = input;
  const panels: Panel[] = [];
  const hardware: HardwarePlacement[] = [];
  const linear: LinearPart[] = [];
  const diagnostics: Diagnostic[] = [];
  const nodes: InteriorNode[] = [];
  const dividers: InteriorDivider[] = [];
  const rails: InteriorRail[] = [];
  const partitionCentres: number[] = [];

  function report(
    nodeId: string,
    key: string,
    params: Diagnostic['params'] = {},
    severity: Diagnostic['severity'] = 'error',
  ): void {
    diagnostics.push({ ruleId: key, severity, key, params, targets: { nodes: [nodeId] } });
  }

  const insetDepths = new Map(
    unit.fronts.flatMap((front) => {
      if (front.kind !== 'hinged' || front.style !== 'inset') return [];
      const t = Math.max(
        0,
        ...Array.from(
          { length: front.leaves },
          (_, i) =>
            catalog.board(
              unit.overrides?.[`${prefix}/hinged:${front.id}:F${i + 1}`]?.boardId ??
                front.boardId ??
                unit.materials.fronts ??
                unit.materials.carcass,
            )?.tAct ?? 0,
        ),
      );
      return t ? [[front.covers, t + 2] as const] : [];
    }),
  );
  function visit(node: LayoutNode, initialBounds: Box3, parentId?: string): void {
    const inset = insetDepths.get(node.id);
    const bounds = inset
      ? { ...initialBounds, max: { ...initialBounds.max, z: Math.min(initialBounds.max.z, opening.zFront - inset) } }
      : initialBounds;
    const nodeInfo = { id: node.id, bounds, ...(parentId === undefined ? {} : { parentId }) };
    if (node.kind === 'cell') {
      nodes.push({ ...nodeInfo, kind: 'cell' });
      if (node.insert?.kind === 'rail') {
        const rail = solveRails({ prefix, cellId: node.id, insert: node.insert, bounds, catalog, precision });
        if (rail.ok) {
          rails.push(...rail.rails);
          linear.push(...rail.linear);
          hardware.push(...rail.hardware);
        } else {
          diagnostics.push(rail.diagnostic);
        }
      }
      return;
    }

    const { axis } = node;
    nodes.push({ ...nodeInfo, kind: 'split', axis });
    const dividerBoards = new Map<string, Board>();
    const axisDividers = [];
    for (const divider of node.dividers) {
      if (divider.kind === 'virtual') {
        axisDividers.push({ thickness: 0 });
        continue;
      }
      const key = `${prefix}/div:${divider.id}`;
      const { carcass, shelves } = unit.materials;
      const defaultBoard = divider.kind === 'partition' ? carcass : (shelves ?? carcass);
      const boardId = unit.overrides?.[key]?.boardId ?? divider.boardId ?? defaultBoard;
      const board = catalog.board(boardId);
      if (!board) {
        report(node.id, 'layout.missingBoard', { id: boardId, dividerId: divider.id });
        return;
      }
      dividerBoards.set(divider.id, board);
      const anchor = divider.anchor?.index;
      const center = anchor === undefined ? undefined : overlapCentres[anchor];
      // Po zmianie liczby skrzydeł zachowujemy drzewo użytkownika i rozwiązujemy nieaktualną kotwicę jak zwykły podział.
      if (anchor !== undefined && center === undefined) {
        report(node.id, 'layout.missingOverlap', { index: anchor, dividerId: divider.id }, 'warning');
      }
      axisDividers.push(center === undefined ? { thickness: board.tAct } : { thickness: board.tAct, center });
    }

    const split = solveSplitAxis({
      start: bounds.min[axis],
      end: bounds.max[axis],
      sizes: node.sizes,
      dividers: axisDividers,
      precision,
    });
    if (!split.ok) {
      report(node.id, 'layout.split', {
        reason: split.reason,
        ...(split.index === undefined ? {} : { index: split.index }),
      });
      return;
    }

    for (const [index, span] of split.dividers.entries()) {
      const divider = node.dividers[index];
      if (!divider) continue;
      const dividerBounds = boxAlong(bounds, axis, span);
      const solvedDivider = { id: divider.id, nodeId: node.id, axis, kind: divider.kind, bounds: dividerBounds };
      const board = dividerBoards.get(divider.id);
      if (!board || divider.kind === 'virtual') {
        dividers.push(solvedDivider);
        continue;
      }
      const key = `${prefix}/div:${divider.id}`;
      const panel = dividerPanel(key, divider.kind, board, dividerBounds, divider.setback ?? 0, precision);
      if (!panel) {
        dividers.push(solvedDivider);
        report(node.id, 'layout.dividerDimensions', { dividerId: divider.id });
        continue;
      }
      panels.push(panel);
      dividers.push({ ...solvedDivider, partKey: key });
      if (node === root && divider.kind === 'partition' && panel.t >= 2 + 2 * precision) {
        partitionCentres.push((span.start + span.end) / 2);
      }
    }

    for (const [index, span] of split.children.entries()) {
      const child = node.children[index];
      if (child) visit(child, boxAlong(bounds, axis, span), node.id);
    }
  }

  const bounds = {
    min: { x: opening.x0, y: opening.y0, z: opening.zRear },
    max: { x: opening.x1, y: opening.y1, z: opening.zFront - frontClearance },
  };
  if (frontClearance < 0 || !Number.isFinite(frontClearance) || bounds.max.z <= bounds.min.z + EPS) {
    report(root.id, 'layout.depth');
  } else {
    visit(root, bounds);
  }
  return { panels, hardware, linear, diagnostics, nodes, dividers, rails, partitionCentres };
}
