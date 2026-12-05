import { accessoryFrontRect, accessoryShape } from '@/core/engine/layout/accessoryShape';
import type { NicheLayout } from '@/core/engine/layout/niche';
import type { InteriorNode, InteriorRail } from '@/core/engine/layout/solve';
import type { InteriorAccessory, InteriorLeg, Panel } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { EPS } from '@/core/numeric/tolerance';
import { formatNumber, pl } from '@/i18n/pl';
import type { Bounds2, Drawing, DrawingEntity, Point2 } from './ir';

export interface FrontDoorBox {
  readonly modulePrefix?: string;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly channel: number;
  readonly hingeSide?: 'L' | 'R';
  readonly fillings?: readonly { key: string; kind: 'board' | 'mirror' | 'glass'; bounds: Bounds2; label: string }[];
  readonly profiles?: readonly { bounds: Bounds2 }[];
}

export interface FrontDrawingInput {
  readonly niche?: NicheLayout | undefined;
  readonly rear?: true;
  readonly modules?: readonly {
    bounds: Bounds2;
    partPrefix: string;
    tierId?: string;
    code: string;
    bottom: boolean;
    doors: boolean;
  }[];
  readonly panels: readonly Panel[];
  readonly nodes: readonly InteriorNode[];
  readonly rails: readonly InteriorRail[];
  readonly accessories?: readonly InteriorAccessory[];
  readonly drawerFronts?: readonly { key: string; bounds: Bounds2 }[];
  readonly legs?: readonly InteriorLeg[];
  readonly facades?: readonly { key: string; label: string; bounds: Bounds2; handle: Bounds2 }[];
  readonly connections?: readonly { from: { key: string; at: Point2 }; to: { key: string; at: Point2 } }[];
  readonly doors?: readonly FrontDoorBox[];
}

const STRUCTURE = new Set(['sideLeft', 'sideRight', 'top', 'bottom', 'plinthFront']);
const INTERIOR = new Set([
  'partition',
  'fixedShelf',
  'adjShelf',
  'drawerLeft',
  'drawerRight',
  'drawerFront',
  'drawerBottom',
  'drawerSpacer',
]);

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

/** Widz stoi po przeciwnej stronie. Wymiary i napisy nadal czyta od lewej do prawej. */
function fromRear(drawing: Drawing, reflection: number): Drawing {
  const point = ({ x, y }: Point2): Point2 => ({ x: reflection - x, y });
  const bounds = ({ min, max }: Bounds2): Bounds2 => ({
    min: { x: reflection - max.x, y: min.y },
    max: { x: reflection - min.x, y: max.y },
  });
  function entity(value: DrawingEntity): DrawingEntity {
    switch (value.kind) {
      case 'line':
        return { ...value, from: point(value.from), to: point(value.to) };
      case 'rectangle':
        return { ...value, bounds: bounds(value.bounds) };
      case 'circle':
        return { ...value, centre: point(value.centre) };
      case 'text':
        return { ...value, position: point(value.position) };
      case 'dimension':
        return {
          ...value,
          from: point(value.from),
          to: point(value.to),
          at: value.axis === 'y' ? reflection - value.at : value.at,
        };
    }
  }
  return {
    ...drawing,
    bounds: bounds(drawing.bounds),
    layers: drawing.layers.map((layer) => ({ ...layer, entities: layer.entities.map(entity) })),
  };
}

/** Rzut ortogonalny gotowych formatek i światła komórek na płaszczyznę XY. */
export function buildFrontView(
  input: FrontDrawingInput,
  showDoors: boolean,
  highlightedAreas: readonly Bounds2[] = [],
): Drawing | undefined {
  const { panels, nodes, rails, doors = [] } = input;
  const carcass = panels
    .filter(
      ({ role }) =>
        (input.rear && role === 'plinthRear') || (STRUCTURE.has(role) && !(input.rear && role === 'plinthFront')),
    )
    .map((p) => rectangle(panelWorldBox(p.placement, p)));
  if (!carcass.length) return undefined;
  const footXs = new Set<string>();
  for (const leg of input.legs ?? []) {
    const { x, y } = leg.centre;
    const projected = [x, y, leg.height].join('/');
    if (footXs.has(projected)) continue;
    footXs.add(projected);
    carcass.push(
      rectangle({ min: { x: x - leg.shaftSize / 2, y }, max: { x: x + leg.shaftSize / 2, y: y + leg.height } }),
    );
  }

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
  const dimensionTop = Math.max(max.y, input.niche?.topMax ?? max.y);
  const dimensions: Dimension[] = [
    dimension('x', { x: min.x, y: max.y }, max, dimensionTop + size * 2.2),
    dimension('y', min, { x: min.x, y: max.y }, min.x - size * 1.35),
  ];

  const modules = input.modules ?? [];
  const modular = modules.length > 1;
  const moduleLabels: DrawingEntity[] = [];
  if (modular) {
    for (const { bounds, code, bottom } of modules) {
      const { min: a, max: b } = bounds;
      const w = b.x - a.x;
      const h = b.y - a.y;
      if (bottom && w < max.x - min.x - EPS)
        dimensions.push(dimension('x', { x: a.x, y: max.y }, { x: b.x, y: max.y }, dimensionTop + size * 0.85));
      if (h < max.y - min.y - EPS)
        dimensions.push({
          ...dimension('y', { x: b.x, y: a.y }, b, b.x - Math.min(size * 0.45, w * 0.08)),
          halo: true,
        });
      const fontSize = Math.min(size * 0.8, (w * 0.55) / (code.length * 0.7), h * 0.24);
      moduleLabels.push({
        kind: 'text',
        value: code,
        position: { x: a.x + w * 0.31, y: b.y - Math.min(h * 0.45, size * 2.8) },
        fontSize,
      });
    }
  }
  const outerSplit = !modular && nodes.find(({ parentId }) => parentId === undefined);
  if (outerSplit && outerSplit.axis === 'x') {
    for (const { parentId, bounds } of nodes) {
      if (parentId !== outerSplit.id) continue;
      dimensions.push(
        dimension('x', { x: bounds.min.x, y: max.y }, { x: bounds.max.x, y: max.y }, dimensionTop + size * 0.88),
      );
    }
  }

  if (!doorsVisible && !modular) {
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
  const frontLeaves: DrawingEntity[] = [];
  if (doorsVisible) {
    for (const { x0, x1, y0, y1, channel, fillings, profiles, hingeSide } of [...doors].sort(
      (a, b) => a.channel - b.channel,
    )) {
      const target = channel === 0 ? rearLeaves : frontLeaves;
      if (!fillings?.length) target.push(rectangle({ min: { x: x0, y: y0 }, max: { x: x1, y: y1 } }));
      for (const f of fillings ?? [])
        target.push({ ...rectangle(f.bounds), surface: f.kind, part: { key: f.key, label: f.label } });
      for (const profile of profiles ?? []) target.push({ ...rectangle(profile.bounds), surface: 'profile' });
      if (hingeSide) {
        const x = hingeSide === 'L' ? x0 : x1;
        const other = hingeSide === 'L' ? x1 : x0;
        for (const y of [y0, y1])
          frontLeaves.push({ kind: 'line', from: { x: other, y }, to: { x, y: (y0 + y1) / 2 } });
      }
    }
  }
  if (showDoors)
    for (const facade of input.facades ?? []) {
      frontLeaves.push({
        ...rectangle(facade.bounds),
        surface: 'board',
        part: { key: facade.key, label: facade.label },
      });
      frontLeaves.push({ ...rectangle(facade.handle), surface: 'profile' });
    }
  const clearModules = new Set(
    doors.filter((door) => door.fillings?.some((f) => f.kind === 'glass')).map((door) => door.modulePrefix),
  );
  const sharedGlass = input.niche && clearModules.size > 0;
  const closed = new Set(
    modules.filter((m) => m.doors && !sharedGlass && !clearModules.has(m.partPrefix)).map((m) => m.partPrefix),
  );
  const visibleInside = (key: string) =>
    !doorsVisible || (modules.length ? !closed.has(key.split('/').slice(0, 2).join('/')) : clearModules.size > 0);
  for (const panel of panels) {
    if (!visibleInside(panel.key)) continue;
    if (panel.role === 'back') backing.push(rectangle(panelWorldBox(panel.placement, panel)));
    if (INTERIOR.has(panel.role)) inside.push(rectangle(panelWorldBox(panel.placement, panel)));
  }
  const projectedRails = Map.groupBy(
    rails.filter(({ key }) => visibleInside(key)),
    ({ from, to }) => `${from.x}/${from.y}/${to.x}/${to.y}`,
  );
  for (const group of projectedRails.values()) {
    const rail = group[0];
    if (!rail) continue;
    const { from, to } = rail;
    fitting.push({ kind: 'line', from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } });
    if (group.length > 1) {
      const fontSize = Math.min(size * 0.65, (to.x - from.x) / 12);
      fitting.push({
        kind: 'text',
        value: `${group.length} drążki w głąb`,
        position: { x: (from.x + to.x) / 2, y: from.y - fontSize * 0.9 },
        fontSize,
      });
    }
  }
  const connections = new Map<string, DrawingEntity>();
  for (const a of input.accessories ?? [])
    if (visibleInside(a.key)) for (const shape of accessoryShape(a)) fitting.push(rectangle(accessoryFrontRect(shape)));
  for (const p of input.drawerFronts ?? []) if (visibleInside(p.key)) fitting.push(rectangle(p.bounds));
  for (const { from, to } of input.connections ?? []) {
    if (!visibleInside(from.key) && !visibleInside(to.key)) continue;
    const ends = [from.at.x, from.at.y, to.at.x, to.at.y].join(',');
    connections.set(ends, { kind: 'line', from: from.at, to: to.at });
  }

  const niche = input.niche;
  const outline: DrawingEntity[] = [];
  if (niche) {
    for (let i = 1; i < niche.survey.length; i++) {
      const from = niche.survey[i - 1],
        to = niche.survey[i];
      if (from && to) outline.push({ kind: 'line', from, to });
    }
    for (const panel of panels.filter((p) => p.role.startsWith('niche') && p.role !== 'nicheReturn'))
      outline.push(rectangle(panelWorldBox(panel.placement, panel)));
  }
  const drawing: Drawing = {
    title: input.rear
      ? doorsVisible
        ? 'Rzut od tyłu z drzwiami'
        : 'Rzut od tyłu bez drzwi'
      : input.facades?.length
        ? showDoors
          ? 'Rzut z frontami'
          : 'Rzut wnętrza'
        : doorsVisible
          ? pl.drawing.frontWithDoors
          : pl.drawing.frontWithoutDoors,
    bounds: {
      min: { x: Math.min(min.x, niche?.leftWall ?? min.x) - size * 2.55, y: min.y - size * 0.55 },
      max: {
        x: Math.max(max.x, niche?.rightWall ?? max.x) + size * 0.65,
        y: Math.max(max.y, niche?.topMax ?? max.y) + size * (modular ? 3.6 : 3.2),
      },
    },
    textSize: size,
    layers: [
      { name: 'BACK', style: 'back', entities: backing },
      { name: 'FITTINGS', style: 'fitting', entities: fitting },
      { name: 'INTERIOR', style: 'interior', entities: inside },
      { name: 'STRUCTURE', style: 'structure', entities: carcass },
      ...(niche
        ? [
            { name: 'NICHE', style: 'structure' as const, entities: outline },
            {
              name: 'OBSTACLES',
              style: 'highlight' as const,
              entities: niche.obstacles.map((o) => rectangle(o.bounds)),
            },
          ]
        : []),
      ...(connections.size
        ? [{ name: 'MODULE_CONNECTORS', style: 'fitting' as const, entities: [...connections.values()] }]
        : []),
      { name: 'DOORS_REAR', style: 'rearDoor', entities: rearLeaves },
      { name: 'DOORS_FRONT', style: 'door', entities: frontLeaves },
      { name: 'MODULES', style: 'dimension', entities: moduleLabels },
      { name: 'DIAGNOSTICS', style: 'highlight', entities: highlightedAreas.map(rectangle) },
      { name: 'DIMENSIONS', style: 'dimension', entities: dimensions },
    ],
  };
  return input.rear ? fromRear(drawing, min.x + max.x) : drawing;
}
