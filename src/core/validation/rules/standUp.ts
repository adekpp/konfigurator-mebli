import type { Diagnostic } from '@/core/engine/types';
import { boxSize } from '@/core/geometry/vec';
import { diagnostic, type Rule } from '../rule';

const TILT_ALLOWANCE = 25;

export const standUp: Rule = ({ project, result }) => {
  const ceiling = project.room?.ceilingH;
  if (ceiling === undefined) return [];
  const units = new Map(project.units.map((unit) => [unit.id, unit]));
  return result.modules.flatMap((module) => {
    const unit = units.get(module.unitId);
    if (!unit) return [];
    const { y: h, z: d } = boxSize(module.bounds);
    const required = Math.hypot(h, d) + TILT_ALLOWANCE;
    const single = unit.bodies.length === 1 && unit.bodies[0]?.tiers.length === 1;
    const issues: Diagnostic[] = [];
    if (!single && module.bounds.max.y > ceiling) {
      issues.push(
        diagnostic('carcass.ceiling', 'warning', { height: module.bounds.max.y, ceiling }, { nodes: [module.tierId] }),
      );
    }
    if (required <= ceiling) return issues;
    const maxHeight = Math.floor(Math.sqrt(Math.max(0, (ceiling - TILT_ALLOWANCE) ** 2 - d ** 2)));
    const issue = diagnostic(
      'standUp',
      'warning',
      { required, ceiling, maxHeight },
      { nodes: [single ? unit.id : module.tierId] },
    );
    const fixes: Diagnostic['fixes'] =
      maxHeight > 0 && single
        ? [{ key: 'standUp.lower', commands: [{ type: 'setUnitDims', unitId: unit.id, dims: { h: maxHeight } }] }]
        : [];
    return [...issues, { ...issue, fixes }];
  });
};
