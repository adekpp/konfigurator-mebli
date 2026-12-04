import type { InteriorNode, InteriorRail } from '@/core/engine/layout/solve';
import type { Panel } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { EPS } from '@/core/numeric/tolerance';
import { formatNumber, pl } from '@/i18n/pl';
import type { Bounds2, Drawing, DrawingEntity, Point2 } from './ir';

export interface FrontDoorBox {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly channel: number;
  readonly fillings?: readonly { key: string; kind: 'board' | 'mirror' | 'glass'; bounds: Bounds2; label: string }[];
  readonly profiles?: readonly { bounds: Bounds2 }[];
}

export interface FrontDrawingInput {
  readonly panels: readonly Panel[];
  readonly nodes: readonly InteriorNode[];
  readonly rails: readonly InteriorRail[];
  readonly doors?: readonly FrontDoorBox[];
}

const STRUCTURE = new Set(['sideLeft', 'sideRight', 'top', 'bottom', 'plinthFront']);
const INTERIOR = new Set(['partition', 'fixedShelf', 'adjShelf']);

type Rectangle = Extract<DrawingEntity, { kind: 'rectangle' }>;
type Dimension = Extract<DrawingEntity, { kind: 'dimension' }>;

function rectangle(bounds: Bounds2): Rectangle {
  const { min, max } = bounds;
  return { kind: 'rectangle', bounds: { min: { x: min.x, y: min.y }, max: { x: max.x, y: max.y } } };
}

function dimension(axis: 'x' | 'y', from: Point2, to: Point2, at: number): Dimension {
  const length = Math.abs(to[axis] - from[axis]);
  return { kind: 'dimension', axis, from, to, at, label: formatNumber(length, 2) };
}

/** Rzut ortogonalny gotowych formatek i światła komórek na płaszczyznę XY. */
export function buildFrontView(
  input: FrontDrawingInput,
  showDoors: boolean,
  highlightedAreas: readonly Bounds2[] = [],
): Drawing | undefined {
  const { panels, nodes, rails, doors = [] } = input;
  const carcass = panels.filter(({ role }) => STRUCTURE.has(role)).map((p) => rectangle(panelWorldBox(p.placement, p)));
  if (!carcass.length) return undefined;

  const min = {
    x: Math.min(...carcass.map(({ bounds }) => bounds.min.x)),
    y: Math.min(...carcass.map(({ bounds }) => bounds.min.y)),
  };
  const max = {
    x: Math.max(...carcass.map(({ bounds }) => bounds.max.x)),
    y: Math.max(...carcass.map(({ bounds }) => bounds.max.y)),
  };
  const size = Math.max(max.x - min.x, max.y - min.y) / 39;
  const doorsVisible = showDoors && doors.length > 0;
  const dimensions: Dimension[] = [
    dimension('x', { x: min.x, y: max.y }, max, max.y + size * 2.2),
    dimension('y', min, { x: min.x, y: max.y }, min.x - size * 1.35),
  ];

  const outerSplit = nodes.find(({ parentId }) => parentId === undefined);
  if (outerSplit?.axis === 'x') {
    for (const { parentId, bounds } of nodes) {
      if (parentId !== outerSplit.id) continue;
      dimensions.push(
        dimension('x', { x: bounds.min.x, y: max.y }, { x: bounds.max.x, y: max.y }, max.y + size * 0.88),
      );
    }
  }

  if (!doorsVisible) {
    const splitById = new Map(nodes.flatMap((node) => (node.axis === 'y' ? [[node.id, node.bounds]] : [])));
    for (const { parentId, bounds } of nodes) {
      const parent = parentId === undefined ? undefined : splitById.get(parentId);
      if (!parent || bounds.max.y - bounds.min.y <= EPS) continue;
      const x = parent.max.x;
      const offset = Math.min(size * 0.7, (parent.max.x - parent.min.x) / 3);
      dimensions.push(dimension('y', { x, y: bounds.min.y }, { x, y: bounds.max.y }, x - offset));
    }
  }

  const backing: Rectangle[] = [];
  const fitting: DrawingEntity[] = [];
  const inside: Rectangle[] = [];
  const rearLeaves: Rectangle[] = [];
  const frontLeaves: Rectangle[] = [];
  if (doorsVisible) {
    for (const { x0, x1, y0, y1, channel, fillings, profiles } of [...doors].sort((a, b) => a.channel - b.channel)) {
      const target = channel === 0 ? rearLeaves : frontLeaves;
      if (!fillings?.length) target.push(rectangle({ min: { x: x0, y: y0 }, max: { x: x1, y: y1 } }));
      for (const f of fillings ?? [])
        target.push({ ...rectangle(f.bounds), surface: f.kind, part: { key: f.key, label: f.label } });
      for (const profile of profiles ?? []) target.push({ ...rectangle(profile.bounds), surface: 'profile' });
    }
  }
  if (!doorsVisible || doors.some((door) => door.fillings?.some((f) => f.kind === 'glass'))) {
    for (const panel of panels) {
      if (panel.role === 'back') backing.push(rectangle(panelWorldBox(panel.placement, panel)));
      if (INTERIOR.has(panel.role)) inside.push(rectangle(panelWorldBox(panel.placement, panel)));
    }
    for (const { from, to } of rails) {
      fitting.push({ kind: 'line', from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } });
    }
  }

  return {
    title: doorsVisible ? pl.drawing.frontWithDoors : pl.drawing.frontWithoutDoors,
    bounds: {
      min: { x: min.x - size * 2.55, y: min.y - size * 0.55 },
      max: { x: max.x + size * 0.65, y: max.y + size * 3.2 },
    },
    textSize: size,
    layers: [
      { name: 'BACK', style: 'back', entities: backing },
      { name: 'FITTINGS', style: 'fitting', entities: fitting },
      { name: 'INTERIOR', style: 'interior', entities: inside },
      { name: 'STRUCTURE', style: 'structure', entities: carcass },
      { name: 'DOORS_REAR', style: 'rearDoor', entities: rearLeaves },
      { name: 'DOORS_FRONT', style: 'door', entities: frontLeaves },
      { name: 'DIAGNOSTICS', style: 'highlight', entities: highlightedAreas.map(rectangle) },
      { name: 'DIMENSIONS', style: 'dimension', entities: dimensions },
    ],
  };
}
