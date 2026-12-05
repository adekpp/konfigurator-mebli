import { DEFAULT_GARMENT_DEPTH } from '@/core/engine/layout/rail';
import { diagnostic, type Rule } from '../rule';

/** Głębokość mierzona od pleców do przodu wnętrza, z wyłączeniem torów (research 03, M1/M2). */
export const hangingDepth: Rule = ({ result }) =>
  result.interiors.flatMap(({ nodes, rails }) => {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    return [...Map.groupBy(rails, ({ cellId }) => cellId).values()].flatMap(([rail]) => {
      if (!rail) return [];
      const bounds = byId.get(rail.cellId)?.bounds;
      if (!bounds) return [];
      const depth = bounds.max.z - bounds.min.z;
      const minimum = rail.requiredDepth ?? DEFAULT_GARMENT_DEPTH;
      if (rail.hangingDepth !== undefined)
        return rail.hangingDepth < minimum
          ? [
              diagnostic(
                'hanging.depthRows',
                'warning',
                { depth, perRow: rail.hangingDepth, minimum, required: 2 * minimum, shortfall: 2 * minimum - depth },
                { nodes: [rail.cellId] },
              ),
            ]
          : [];
      if (depth >= (rail.requiredDepth ?? 580)) return [];
      return [
        diagnostic('hanging.depth', depth < minimum ? 'warning' : 'info', { depth, minimum }, { nodes: [rail.cellId] }),
      ];
    });
  });
