import { diagnostic, type Rule } from '../rule';

/** Masa ruchomych formatek po uwzględnieniu indywidualnych nadpisań materiałów. */
export const drawerWeight: Rule = ({ result, catalog }) => {
  const drawers = result.interiors.flatMap((layout) => layout.drawers);
  if (!drawers.length) return [];
  const panels = new Map(result.panels.map((p) => [p.key, p]));
  return drawers.flatMap((d) => {
    const system = catalog.drawerSystem(d.systemId);
    if (!system) return [];
    const parts = [d.left, d.right, d.front, d.back, d.bottom];
    if (d.undermount && d.facade) parts.push(d.facade.key);
    const mass = parts.reduce((sum, key) => {
      const p = panels.get(key);
      return sum + (p ? (p.l * p.w * (catalog.board(p.boardId)?.kgM2 ?? 0)) / 1e6 : 0);
    }, 0);
    return mass >= system.maxLoadKg
      ? [diagnostic('drawer.weight', 'error', { mass, limit: system.maxLoadKg }, { nodes: [d.cellId], parts })]
      : [];
  });
};
