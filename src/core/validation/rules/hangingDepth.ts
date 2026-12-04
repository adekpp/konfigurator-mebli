import { diagnostic, type Rule } from '../rule';

/** Głębokość mierzona od pleców do przodu wnętrza, z wyłączeniem torów (research 03, M1/M2). */
export const hangingDepth: Rule = ({ result }) =>
  result.interiors.flatMap(({ nodes, rails }) => {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    return rails.flatMap((rail) => {
      const bounds = byId.get(rail.cellId)?.bounds;
      if (!bounds) return [];
      const depth = bounds.max.z - bounds.min.z;
      if (depth >= 580) return [];
      return [
        diagnostic(
          'hanging.depth',
          depth < 550 ? 'warning' : 'info',
          { depth, minimum: 550 },
          { nodes: [rail.cellId] },
        ),
      ];
    });
  });
