import { DEFAULT_GARMENT_HEIGHT } from '@/core/engine/layout/rail';
import { diagnostic, type Rule } from '../rule';

/** Minimalna wolna wysokość pod drążkiem na krótkie ubrania (research 03, M1). */
export const railClearance: Rule = ({ result }) =>
  result.interiors.flatMap(({ rails, nodes }) =>
    [...Map.groupBy(rails, ({ cellId }) => cellId)].flatMap(([cellId, group]) => {
      const height = Math.min(...group.map(({ hangingHeight }) => hangingHeight));
      const minimum = group[0]?.requiredHeight ?? DEFAULT_GARMENT_HEIGHT;
      if (height >= minimum) return [];
      const bounds = nodes.find(({ id }) => id === cellId)?.bounds;
      if (bounds && group.some(({ level }) => level === 'lower')) {
        const total = bounds.max.y - bounds.min.y;
        const required = total + 2 * (minimum - height);
        return [
          diagnostic('rail.clearanceLevels', 'warning', { height, minimum, total, required }, { nodes: [cellId] }),
        ];
      }
      return [
        diagnostic(
          group[0]?.requiredHeight === undefined ? 'rail.clearance' : 'rail.clearanceMeasured',
          'warning',
          { height, minimum },
          { nodes: [cellId] },
        ),
      ];
    }),
  );
