import { axisOf, type SignedAxis, signOf } from '@/core/geometry/axis6';
import { faceTowards } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import type { FurnitureUnit } from '@/core/model/schema';
import { intersects, nicheIssue } from '../parts/nicheTrim';
import type { Diagnostic, HardwarePlacement, Hole, Panel } from '../types';
import { placed } from './contact';
import { canDrill, drill } from './holes';

const fixedParts = new Set([
  'sideLeft',
  'sideRight',
  'top',
  'bottom',
  'back',
  'partition',
  'fixedShelf',
  'plinthFront',
  'plinthRear',
]);

/** Dostęp od strony wkręcania; zewnętrzne ściany nie wymagają miejsca na wkrętarkę za maskownicą. */
function approach(point: Vec3, dir: SignedAxis, length: number): Box3 {
  const axis = axisOf(dir);
  const end = point[axis] + signOf(dir) * length;
  const min = { x: point.x - 12, y: point.y - 12, z: point.z - 12 };
  const max = { x: point.x + 12, y: point.y + 12, z: point.z + 12 };
  min[axis] = Math.min(point[axis], end);
  max[axis] = Math.max(point[axis], end);
  return { min, max };
}

/** Rozstaw na gotowych częściach. Sprawdzamy obie drogi wkrętu, obróbkę złączy i stałe przegrody
 * po złożeniu korpusów. Przeloty w formatkach do trasowania wyznacza monter po dopasowaniu. */
export function placeNicheScrews(
  panels: readonly Panel[],
  hardware: readonly HardwarePlacement[],
  units: readonly FurnitureUnit[],
) {
  const diagnostics: Diagnostic[] = [];
  const pieces = new Map(panels.map((p) => [p.key, placed(p)]));
  const reserved = new Map<string, Hole[]>();
  const machining = new Map<string, Hole[]>();
  const ordered = hardware.map((f) => {
    if (f.assembly.action !== 'nicheTrim') return f;
    const [partKey, hostKey] = f.assembly.parts;
    const part = pieces.get(partKey ?? '')?.panel,
      host = pieces.get(hostKey ?? '')?.panel;
    if (!part || !host) return f;
    const unit = units.find((u) => part.key.startsWith(`${u.id}/`));
    if (!unit) return f;
    const faceFirst = part.role === 'nicheFiller';
    const [entry, receiver] = faceFirst ? [part, host] : [host, part];
    const dir: SignedAxis = faceFirst
      ? '+z'
      : part.role === 'nicheReturn'
        ? host.role === 'sideLeft'
          ? '+x'
          : '-x'
        : '-y';
    const adjust = dir === '-y' ? 'x' : 'y';
    const blockers = [...pieces.values()].filter(
      ({ panel }) =>
        panel.key.startsWith(`${unit.id}/`) &&
        fixedParts.has(panel.role) &&
        panel.key !== entry.key &&
        panel.key !== receiver.key,
    );
    const access = Math.max(75, unit.construction.assembly?.toolSpace ?? 0);
    const obstacles = (unit.niche?.obstacles ?? []).map((o) => ({
      min: { x: o.x, y: o.y, z: o.z },
      max: { x: o.x + o.w, y: o.y + o.h, z: o.z + o.d },
    }));
    for (const offset of [0, 28, -28, 52, -52]) {
      const position = { ...f.position, [adjust]: f.position[adjust] + offset };
      const tool = approach(position, dir, access);
      if (blockers.some((p) => intersects(p.box, tool)) || obstacles.some((box) => intersects(box, tool))) continue;
      const through = drill(entry, faceTowards(entry.placement.axes, dir), position, {
        dia: 4.5,
        depth: 'through',
        purpose: 'nicheFixing',
      });
      const shank = drill(receiver, faceTowards(receiver.placement.axes, dir), position, {
        dia: 4,
        depth: 30 - entry.t,
        purpose: 'nicheFixing',
      });
      const occupied = (p: Panel) => reserved.get(p.key) ?? [...p.machining];
      const free = (p: Panel, h: Hole) =>
        !occupied(p).some((other) => other.face === h.face && other.x === h.x && other.y === h.y && other.z === h.z) &&
        canDrill(p, h, occupied(p));
      if (!free(entry, through) || !free(receiver, shank)) continue;
      reserved.set(entry.key, [...occupied(entry), through]);
      reserved.set(receiver.key, [...occupied(receiver), shank]);
      if (!entry.scribeBlank) machining.set(entry.key, [...(machining.get(entry.key) ?? entry.machining), through]);
      return { ...f, position };
    }
    if (!diagnostics.some((d) => d.targets.parts?.includes(part.key)))
      diagnostics.push({
        ...nicheIssue(unit.id, 'niche.fixing', { part: part.key.split('/').at(-1) ?? part.key }),
        targets: { nodes: [unit.id], parts: [part.key, host.key] },
      });
    return f;
  });
  return {
    hardware: ordered,
    diagnostics,
    panels: panels.map((p) => (machining.has(p.key) ? { ...p, machining: machining.get(p.key) ?? p.machining } : p)),
  };
}
