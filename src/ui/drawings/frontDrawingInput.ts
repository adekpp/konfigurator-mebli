import type { BuildResult } from '@/core/engine/types';
import type { FurnitureUnit } from '@/core/model/schema';
import { moduleCode } from '@/core/outputs/labels';
import { moduleConnections } from '@/core/outputs/moduleConnections';
import type { FrontDrawingInput } from '@/drawings/frontView';

/** Poszczególne szafy mają własne lokalne początki współrzędnych. */
export function frontDrawingInput(design: BuildResult, unit: FurnitureUnit | undefined): FrontDrawingInput {
  const interiors = design.interiors.filter((item) => item.unitId === unit?.id);
  const prefix = `${unit?.id}/`;
  const sliding = design.sliding.filter((front) => front.partPrefix.startsWith(prefix));
  const panels = design.panels.filter((panel) => panel.key.startsWith(prefix));
  return {
    modules: unit
      ? design.modules
          .filter(({ unitId }) => unit.id === unitId)
          .map(({ bounds, partPrefix, bodyIndex, tierIndex, tierId }) => ({
            bounds,
            partPrefix,
            code: moduleCode(unit, bodyIndex, tierIndex),
            bottom: tierIndex === 0,
            doors: sliding.some((front) => front.tierId === tierId),
          }))
      : [],
    panels,
    connections: moduleConnections(panels, design.hardware),
    nodes: interiors.flatMap(({ nodes }) => nodes),
    rails: interiors.flatMap(({ rails }) => rails),
    drawerFronts: interiors.flatMap((l) =>
      l.drawers.flatMap((d) => d.metal?.profiles.filter((p) => p.role === 'front' || p.role === 'frontBracket') ?? []),
    ),
    doors: sliding.flatMap(({ leaves, leafY0, leafY1 }) =>
      leaves.map(({ x0, x1, channel }) => ({ x0, x1, y0: leafY0, y1: leafY1, channel })),
    ),
  };
}
