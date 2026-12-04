import type { Diagnostic } from '@/core/engine/types';
import { boxSize } from '@/core/geometry/vec';
import { diagnostic, type Rule } from '../rule';

const TILT_ALLOWANCE = 25;

export const standUp: Rule = ({ project, result }) => {
  const units = new Map(project.units.map((unit) => [unit.id, unit]));
  return result.modules.flatMap((module) => {
    const unit = units.get(module.unitId);
    if (!unit) return [];
    const ceiling = Math.min(
      project.room?.ceilingH ?? Infinity,
      unit.niche && unit.type === 'builtIn' ? Math.min(...unit.niche.h) : Infinity,
    );
    if (!Number.isFinite(ceiling)) return [];
    const { y: h, z: d } = boxSize(module.bounds);
    if (unit.construction.assembly?.mode === 'upright') {
      const topSystem = Math.max(
        0,
        ...result.sliding
          .filter((f) => f.tierId === module.tierId && f.partPrefix.startsWith(`${module.partPrefix}/`))
          .map((f) => f.aboveCarcass),
      );
      const required = Math.max(
        h + (unit.construction.assembly.supportHeight ?? 0) + 10,
        module.bounds.max.y + topSystem + 10,
      );
      return ceiling < required
        ? [diagnostic('upright.height', 'warning', { required, ceiling }, { nodes: [module.tierId] })]
        : [];
    }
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
      maxHeight > 0 && single && unit.type !== 'builtIn'
        ? [{ key: 'standUp.lower', commands: [{ type: 'setUnitDims', unitId: unit.id, dims: { h: maxHeight } }] }]
        : [];
    return [...issues, { ...issue, fixes }];
  });
};
