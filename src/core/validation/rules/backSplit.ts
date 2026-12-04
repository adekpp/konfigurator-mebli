import { diagnostic, type Rule } from '../rule';

export const backSplit: Rule = ({ result, project }) =>
  project.units.flatMap((unit) => {
    const prefix = `${unit.id}/`;
    const parts = result.panels
      .filter((panel) => panel.role === 'back' && panel.key.startsWith(prefix))
      .map((panel) => panel.key);
    return parts.length > 1 ? [diagnostic('back.split', 'info', { count: parts.length }, { parts })] : [];
  });
