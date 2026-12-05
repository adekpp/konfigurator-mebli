import { canDrill } from '@/core/engine/joints/holes';
import { diagnostic, type Rule } from '../rule';

/** Karta podaje tylko punkt trasowania. Przy kolizjach liczy się cały wkręt prowadnicy. */
export const drawerMounting: Rule = ({ result }) => {
  const drawers = result.interiors.flatMap((layout) =>
    layout.drawers.filter((drawer) => drawer.metal || drawer.undermount),
  );
  if (!drawers.length) return [];
  const isRunner = ({ purpose }: { purpose: string }) =>
    purpose === 'blumRunnerMark' || purpose === 'undermountRunnerMark';
  return result.panels.flatMap((panel) => {
    if (!panel.machining.some(isRunner)) return [];
    const mounted = drawers.filter(
      (drawer) => drawer.supports.includes(panel.key) || drawer.spacers.includes(panel.key),
    );
    const operations = panel.machining;
    const clash = operations.some(
      (hole, i) =>
        isRunner(hole) &&
        !canDrill(
          panel,
          hole,
          operations.filter((_, j) => j !== i),
        ),
    );
    return clash
      ? [
          diagnostic(
            'drawer.runnerCollision',
            'error',
            {},
            { parts: [panel.key], nodes: [...new Set(mounted.map((drawer) => drawer.cellId))] },
          ),
        ]
      : [];
  });
};
