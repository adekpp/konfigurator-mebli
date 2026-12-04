import { diagnostic, type Rule } from '../rule';

export const wallFixing: Rule = ({ project }) =>
  project.units.flatMap((unit) =>
    unit.type === 'wardrobe' && unit.construction.wallFixing === false
      ? [diagnostic('wallFixing', 'warning', {}, { nodes: [unit.id] })]
      : [],
  );
