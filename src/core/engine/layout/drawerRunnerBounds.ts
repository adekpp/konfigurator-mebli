import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3 } from '@/core/geometry/vec';
import type { InteriorDrawer, Panel } from '../types';

/** Obwiednia prowadnicy na fizycznym boku skrzynki w jego położeniu zamkniętym. */
export function drawerRunnerBounds(drawer: InteriorDrawer, side: Panel): Box3 {
  const { min, max } = panelWorldBox(side.placement, side);
  const x = side.key === drawer.left ? min.x - drawer.sideClearance : max.x;
  return {
    min: { x, y: drawer.runnerY - drawer.runnerHeight / 2, z: min.z },
    max: { x: x + drawer.sideClearance, y: drawer.runnerY + drawer.runnerHeight / 2, z: max.z },
  };
}
