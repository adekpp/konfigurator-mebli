import type { BuildResult } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { FurnitureUnit } from '@/core/model/schema';
import { moduleCode } from '@/core/outputs/labels';
import { moduleConnections } from '@/core/outputs/moduleConnections';
import type { FrontDrawingInput } from '@/drawings/frontView';
import { fillingLabel } from '@/ui/selection';

/** Poszczególne szafy mają własne lokalne początki współrzędnych. */
export function frontDrawingInput(
  design: BuildResult,
  unit: FurnitureUnit | undefined,
  side: 'front' | 'rear' = 'front',
): FrontDrawingInput {
  const interiors = design.interiors.filter((item) => item.unitId === unit?.id);
  const prefix = `${unit?.id}/`;
  const fronts = design.sliding.filter((front) => front.partPrefix.startsWith(prefix));
  const sliding = fronts.filter((front) => (front.side ?? 'front') === side);
  const panels = design.panels.filter((panel) => panel.key.startsWith(prefix));
  const niche = design.niches?.find((n) => n.unitId === unit?.id);
  return {
    ...(niche && { niche }),
    ...(side === 'rear' && { rear: true }),
    modules: unit
      ? design.modules
          .filter(({ unitId }) => unit.id === unitId)
          .map(({ bounds, partPrefix, bodyIndex, tierIndex, tierId }) => ({
            bounds,
            partPrefix,
            tierId,
            code: moduleCode(unit, bodyIndex, tierIndex),
            bottom: tierIndex === 0,
            doors: sliding.some((front) => front.nicheMount || front.tierId === tierId),
          }))
      : [],
    panels,
    legs: interiors.flatMap((l) => l.legs ?? []),
    facades:
      side === 'rear'
        ? []
        : interiors.flatMap((l) =>
            l.drawers.flatMap((d) => {
              const f = d.facade;
              if (!f) return [];
              const panel = panels.find((p) => p.key === f.key);
              if (!panel) return [];
              const { x, y } = f.handleCentre;
              return [
                {
                  key: f.key,
                  label: design.partLabels[f.key] ?? 'Front szuflady',
                  bounds: panelWorldBox(panel.placement, panel),
                  handle: {
                    min: { x: x - f.length / 2, y: y - f.width / 2 },
                    max: { x: x + f.length / 2, y: y + f.width / 2 },
                  },
                },
              ];
            }),
          ),
    connections: moduleConnections(panels, design.hardware),
    nodes: interiors.flatMap(({ nodes }) => nodes),
    rails: interiors.flatMap(({ rails }) => rails),
    accessories: interiors.flatMap((i) => i.accessories ?? []),
    drawerFronts:
      side === 'rear'
        ? []
        : interiors.flatMap((l) =>
            l.drawers.flatMap(
              (d) => d.metal?.profiles.filter((p) => p.role === 'front' || p.role === 'frontBracket') ?? [],
            ),
          ),
    doors: [
      ...sliding.flatMap(({ leaves, leafY0, leafY1, partPrefix }) =>
        leaves.map(({ x0, x1, channel, fillings, profiles }, leaf) => ({
          x0,
          x1,
          y0: leafY0,
          y1: leafY1,
          channel,
          modulePrefix: partPrefix.slice(0, partPrefix.lastIndexOf('/')),
          ...(profiles && {
            profiles,
            fillings: fillings.map((f, i) => ({
              ...f,
              label: fillingLabel(f.kind, leaf, i, fronts.length > 1 ? design.partLabels[f.key] : undefined),
            })),
          }),
        })),
      ),
      ...(side === 'rear' ? [] : interiors).flatMap((interior) =>
        (interior.hinged ?? []).map((leaf) => ({
          x0: leaf.bounds.min.x,
          x1: leaf.bounds.max.x,
          y0: leaf.bounds.min.y,
          y1: leaf.bounds.max.y,
          channel: 1,
          hingeSide: leaf.side,
          fillings: [
            {
              key: leaf.key,
              kind: 'board' as const,
              bounds: leaf.bounds,
              label: design.partLabels[leaf.key] ?? leaf.key,
            },
          ],
        })),
      ),
    ],
  };
}
