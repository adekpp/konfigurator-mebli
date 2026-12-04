import type { BuildResult } from '@/core/engine/types';
import type { FrontDrawingInput } from '@/drawings/frontView';

/** Poszczególne szafy mają własne lokalne początki współrzędnych. */
export function frontDrawingInput(design: BuildResult, unitId?: string): FrontDrawingInput {
  const interiors = unitId ? design.interiors.filter((item) => item.unitId === unitId) : design.interiors;
  const prefix = `${unitId}/`;
  const sliding = unitId ? design.sliding.filter((front) => front.partPrefix.startsWith(prefix)) : design.sliding;
  return {
    panels: unitId ? design.panels.filter((panel) => panel.key.startsWith(prefix)) : design.panels,
    nodes: interiors.flatMap(({ nodes }) => nodes),
    rails: interiors.flatMap(({ rails }) => rails),
    doors: sliding.flatMap(({ leaves, leafY0, leafY1 }) =>
      leaves.map(({ x0, x1, channel, fillings, profiles }, leaf) => ({
        x0,
        x1,
        y0: leafY0,
        y1: leafY1,
        channel,
        ...(profiles && {
          profiles,
          fillings: fillings.map((f, i) => ({
            ...f,
            label: `${f.kind === 'board' ? 'Płyta' : f.kind === 'mirror' ? 'Lustro' : 'Szkło'} · skrzydło ${leaf + 1}, wypełnienie ${i + 1}`,
          })),
        }),
      })),
    ),
  };
}
