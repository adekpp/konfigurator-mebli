import type { BuildGeometry, Panel } from '@/core/engine/types';
import { faceNormalWorld } from '@/core/geometry/panelFrame';
import { add, scale, type Vec3 } from '@/core/geometry/vec';

function exposedFace(panel: Panel, position: Vec3) {
  const direction = faceNormalWorld(panel.placement.axes, 'A');
  return { key: panel.key, at: add(position, scale(direction, panel.t)), direction };
}

/** Końce złącza na odsłoniętych licach płyt, wyznaczone ze wspólnej osi wiercenia. */
export function moduleConnections(panels: BuildGeometry['panels'], hardware: BuildGeometry['hardware']) {
  const joints = hardware.filter((h) => h.assembly.action === 'couple');
  if (!joints.length) return [];
  const byKey = new Map(panels.map((p) => [p.key, p]));
  return joints.flatMap(({ assembly, position }) => {
    const [a, b] = assembly.parts;
    const first = a && byKey.get(a);
    const second = b && byKey.get(b);
    if (!first || !second) return [];
    return [{ from: exposedFace(first, position), to: exposedFace(second, position) }];
  });
}
