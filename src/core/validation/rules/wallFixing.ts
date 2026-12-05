import { hasRearSlidingFront } from '@/core/model/traverse';
import { diagnostic, type Rule } from '../rule';

export const wallFixing: Rule = ({ project }) =>
  project.units.flatMap((unit) => {
    if (hasRearSlidingFront(unit)) {
      return unit.construction.twoSidedMounting?.trim()
        ? []
        : [diagnostic('sliding.twoSidedMounting', 'warning', {}, { nodes: [unit.id] })];
    }
    return unit.type === 'wardrobe' && unit.construction.wallFixing === false
      ? [diagnostic('wallFixing', 'warning', {}, { nodes: [unit.id] })]
      : [];
  });
