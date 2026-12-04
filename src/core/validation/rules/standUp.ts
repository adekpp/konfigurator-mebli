import type { Diagnostic } from '@/core/engine/types';
import { diagnostic, type Rule } from '../rule';

const TILT_ALLOWANCE = 25;

export const standUp: Rule = ({ project }) => {
  const ceiling = project.room?.ceilingH;
  if (ceiling === undefined) return [];
  return project.units.flatMap((unit) => {
    if (unit.type !== 'wardrobe') return [];
    const { h, d } = unit.dims;
    const required = Math.hypot(h, d) + TILT_ALLOWANCE;
    if (required <= ceiling) return [];
    const maxHeight = Math.floor(Math.sqrt(Math.max(0, (ceiling - TILT_ALLOWANCE) ** 2 - d ** 2)));
    const issue = diagnostic('standUp', 'warning', { required, ceiling, maxHeight }, { nodes: [unit.id] });
    const fixes: Diagnostic['fixes'] =
      maxHeight > 0
        ? [{ key: 'standUp.lower', commands: [{ type: 'setUnitDims', unitId: unit.id, dims: { h: maxHeight } }] }]
        : [];
    return [{ ...issue, fixes }];
  });
};
