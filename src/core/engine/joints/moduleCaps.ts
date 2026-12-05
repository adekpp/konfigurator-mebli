import type { Box3 } from '@/core/geometry/vec';
import { CONTACT_TOL, EPS } from '@/core/numeric/tolerance';
import type { CarcassModule, HardwarePlacement, Panel } from '../types';
import { placed } from './contact';
import { moduleContacts } from './moduleContacts';

interface Cover {
  readonly axis: 'x' | 'y';
  readonly plane: number;
  readonly box: Box3;
}

/** Zaślepka wymaga odsłoniętego łba. Wkręty i otwory pozostają również na zakrytych stykach. */
export function visibleModuleCaps(
  modules: readonly CarcassModule[],
  panels: readonly Panel[],
  hardware: readonly HardwarePlacement[],
): readonly HardwarePlacement[] {
  const groups = [...Map.groupBy(modules, (m) => m.unitId).values()].filter((group) => group.length > 1);
  if (!groups.length) return hardware;
  const faces = panels.filter((p) => ['sideLeft', 'sideRight', 'top', 'bottom'].includes(p.role));
  const byKey = new Map(faces.map((p) => [p.key, placed(p)]));
  const covers = new Map<string, Cover[]>();
  function cover(key: string, value: Cover) {
    const existing = covers.get(key);
    if (existing) existing.push(value);
    else covers.set(key, [value]);
  }
  for (const group of groups) {
    for (const { first, second, axis } of moduleContacts(group, byKey)) {
      const a = first.box.max[axis];
      const b = second.box.min[axis];
      if (Math.abs(a - b) > CONTACT_TOL) continue;
      cover(first.panel.key, { axis, plane: a, box: second.box });
      cover(second.panel.key, { axis, plane: b, box: first.box });
      if (axis === 'y') {
        // Boki nadstawki opierają się na pełnym blacie także poza obrysem jej dolnego wieńca.
        const upper = second.panel.key.slice(0, -'/bottom'.length);
        for (const suffix of ['/side:L', '/side:R']) {
          const side = byKey.get(`${upper}${suffix}`);
          if (side && Math.abs(a - side.box.min.y) <= CONTACT_TOL)
            cover(first.panel.key, { axis, plane: a, box: side.box });
        }
      }
    }
  }
  return hardware.filter(({ assembly, position }) => {
    const host = assembly.parts[0];
    if (assembly.action !== 'finish' || !host) return true;
    return !covers.get(host)?.some(({ axis, plane, box }) => {
      const across = axis === 'x' ? 'y' : 'x';
      return (
        Math.abs(position[axis] - plane) <= EPS &&
        position[across] >= box.min[across] - EPS &&
        position[across] <= box.max[across] + EPS &&
        position.z >= box.min.z - EPS &&
        position.z <= box.max.z + EPS
      );
    });
  });
}
