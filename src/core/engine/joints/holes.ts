import { faceNormalLocal, type PanelFace, toLocal } from '@/core/geometry/panelFrame';
import { AXES, type Axis, type Vec3 } from '@/core/geometry/vec';
import { q } from '@/core/numeric/round';
import { approxEq, EPS } from '@/core/numeric/tolerance';
import type { Hole, Panel } from '../types';

type HoleSpecs = Pick<Hole, 'dia' | 'depth' | 'cb' | 'purpose'>;

interface HoleAxis {
  readonly axis: Axis;
  readonly sign: number;
}

function holeAxis(face: PanelFace): HoleAxis {
  const direction = faceNormalLocal(face);
  if (direction.x !== 0) return { axis: 'x', sign: direction.x };
  if (direction.y !== 0) return { axis: 'y', sign: direction.y };
  return { axis: 'z', sign: direction.z };
}

function localSize(panel: Panel): Vec3 {
  return { x: panel.l, y: panel.w, z: panel.t };
}

export function drill(panel: Panel, face: PanelFace, point: Vec3, specs: HoleSpecs): Hole {
  const { axis, sign } = holeAxis(face);
  const exact = toLocal(panel.placement, point);
  const local = { x: q(exact.x, 0.1), y: q(exact.y, 0.1), z: q(exact.z, 0.1) };
  local[axis] = sign < 0 ? 0 : localSize(panel)[axis];
  return { kind: 'hole', face, ...local, ...specs, by: 'diy' };
}

function radius(hole: Hole): number {
  return Math.max(hole.dia, hole.cb?.dia ?? 0) / 2;
}

export function holeFits(panel: Panel, hole: Hole): boolean {
  const extent = localSize(panel);
  const { axis } = holeAxis(hole.face);
  if (hole.depth !== 'through' && (hole.depth <= 0 || hole.depth > extent[axis] + EPS)) return false;
  const inset = radius(hole);
  return AXES.every((a) => a === axis || (hole[a] >= inset - EPS && hole[a] <= extent[a] - inset + EPS));
}

function holeEnd(panel: Panel, hole: Hole): Vec3 {
  const { axis, sign } = holeAxis(hole.face);
  const end = { x: hole.x, y: hole.y, z: hole.z };
  end[axis] -= sign * (hole.depth === 'through' ? localSize(panel)[axis] : hole.depth);
  return end;
}

function sameHole(a: Hole, b: Hole): boolean {
  return (
    a.face === b.face &&
    a.depth === b.depth &&
    a.dia === b.dia &&
    a.cb?.dia === b.cb?.dia &&
    a.cb?.depth === b.cb?.depth &&
    AXES.every((axis) => approxEq(a[axis], b[axis]))
  );
}

/** Odległość między odcinkami osi wierceń, z 2 mm materiału pomiędzy otworami. */
function collide(panel: Panel, a: Hole, b: Hole): boolean {
  const aEnd = holeEnd(panel, a);
  const bEnd = holeEnd(panel, b);
  const distanceSquared = AXES.reduce((sum, axis) => {
    const gap = Math.max(
      0,
      Math.min(a[axis], aEnd[axis]) - Math.max(b[axis], bEnd[axis]),
      Math.min(b[axis], bEnd[axis]) - Math.max(a[axis], aEnd[axis]),
    );
    return sum + gap * gap;
  }, 0);
  return distanceSquared < (radius(a) + radius(b) + 2 - EPS) ** 2;
}

export function canDrill(panel: Panel, hole: Hole, existing: readonly Hole[]): boolean {
  const occupied = hole.fastener ? { ...hole, ...hole.fastener } : hole;
  const end = holeEnd(panel, occupied);
  const clearance = radius(occupied) + 2;
  for (const groove of panel.grooves ?? []) {
    const y = panel.w - groove.inset - groove.width;
    const z = groove.face === 'A' ? panel.t - groove.depth : 0;
    const gapY = Math.max(0, y - Math.max(hole.y, end.y), Math.min(hole.y, end.y) - (y + groove.width));
    const gapZ = Math.max(0, z - Math.max(hole.z, end.z), Math.min(hole.z, end.z) - (z + groove.depth));
    if (Math.hypot(gapY, gapZ) < clearance - EPS) return false;
  }
  return (
    holeFits(panel, occupied) &&
    existing.every(
      (other) =>
        sameHole(other, hole) || !collide(panel, occupied, other.fastener ? { ...other, ...other.fastener } : other),
    )
  );
}

export function addHole(target: Hole[], hole: Hole): void {
  if (!target.some((other) => sameHole(other, hole))) target.push(hole);
}
