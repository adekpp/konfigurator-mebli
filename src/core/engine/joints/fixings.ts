import type { Catalog } from '@/core/catalog/types';
import type { Axis } from '@/core/geometry/vec';
import { CONTACT_TOL, OVERLAP_TOL } from '@/core/numeric/tolerance';
import type { HardwarePlacement } from '../types';
import { fastenerPositions } from './confirmats';
import type { PlacedPanel } from './contact';

const NAIL_HOST_ROLES = new Set<string>(['sideLeft', 'sideRight', 'bottom', 'top', 'partition']);
const NAIL_ID = 'gwozdz-1.2x16';

export function placeBackNails(panels: readonly PlacedPanel[], catalog: Catalog): HardwarePlacement[] {
  if (!catalog.item(NAIL_ID)) return [];
  const backs = panels.filter(({ panel }) => panel.role === 'back');
  const hosts = panels.filter(({ panel }) => NAIL_HOST_ROLES.has(panel.role));
  const hardware: HardwarePlacement[] = [];
  for (const { box: back, panel: backPanel } of backs) {
    for (const { box: host, panel: hostPanel } of hosts) {
      if (Math.abs(host.min.z - back.max.z) > CONTACT_TOL) continue;
      const start = { x: Math.max(back.min.x, host.min.x), y: Math.max(back.min.y, host.min.y) };
      const end = { x: Math.min(back.max.x, host.max.x), y: Math.min(back.max.y, host.max.y) };
      if (end.x - start.x <= OVERLAP_TOL || end.y - start.y <= OVERLAP_TOL) continue;
      const run: 'x' | 'y' = end.x - start.x > end.y - start.y ? 'x' : 'y';
      const other: Axis = run === 'x' ? 'y' : 'x';
      // Rozstaw z ręcznego wzorca i zgłoszenia #57. Zalecenie producenta wciąż jest do potwierdzenia.
      for (const at of fastenerPositions(start[run], end[run], 20, 100, 1)) {
        const position = { x: 0, y: 0, z: back.min.z };
        position[run] = at;
        position[other] = (end[other] + start[other]) / 2;
        hardware.push({
          itemId: NAIL_ID,
          position,
          assembly: { action: 'back', parts: [backPanel.key, hostPanel.key] },
        });
      }
    }
  }
  return hardware;
}

export function placeWallBrackets(panels: readonly PlacedPanel[], catalog: Catalog): HardwarePlacement[] {
  const system = catalog.data.wallFixings[0];
  const top = panels.find(({ panel }) => panel.role === 'top');
  if (!system || !top) return [];
  const { min, max } = top.box;
  return Array.from({ length: system.perUnit }, (_, index) => {
    const fraction = (index + 1) / (system.perUnit + 1);
    return {
      itemId: system.bracketItemId,
      assembly: { action: 'anchor', parts: [top.panel.key] },
      position: { x: min.x + fraction * (max.x - min.x), y: max.y, z: min.z },
    };
  });
}
