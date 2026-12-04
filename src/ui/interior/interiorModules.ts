import type { BuildResult, InteriorLayout, SlidingFrontLayout } from '@/core/engine/types';
import type { Box3 } from '@/core/geometry/vec';
import type { EditorModule } from '@/ui/modules';

export function frontRect({ min, max }: Box3) {
  return { x: min.x, y: -max.y, width: max.x - min.x, height: max.y - min.y };
}

export interface InteriorModule {
  readonly code: string;
  readonly label: string;
  readonly layout: InteriorLayout;
  readonly bounds: Box3;
  readonly opening: Box3;
  readonly front: SlidingFrontLayout | undefined;
  readonly overlaps: readonly number[];
}

export function visibleInteriors(
  design: BuildResult,
  modules: readonly EditorModule[],
  unitId: string | undefined,
): InteriorModule[] {
  const layouts = new Map(design.interiors.filter((l) => l.unitId === unitId).map((l) => [l.tierId, l]));
  const boxes = new Map(design.modules.filter((m) => m.unitId === unitId).map((m) => [m.tierId, m.bounds]));
  const shared = design.sliding.find((f) => f.nicheMount && f.tierId === unitId);
  return modules
    .filter((m) => m.unit.id === unitId)
    .flatMap(({ tier, code, body, unit }) => {
      const layout = layouts.get(tier.id),
        bounds = boxes.get(tier.id),
        opening = layout?.nodes[0]?.bounds;
      if (!layout || !opening || !bounds) return [];
      const front = shared ?? design.sliding.find((f) => f.tierId === tier.id);
      // Indeksy kotwic w solveInterior są lokalne dla światła danego poziomu, również przy wspólnych drzwiach wnęki.
      const overlaps = front?.overlapCentres.filter((x) => x > opening.min.x && x < opening.max.x) ?? [];
      const level = body.tiers.findIndex((t) => t.id === tier.id);
      const label =
        unit.bodies.length > 1
          ? code
          : level === 0
            ? 'Korpus dolny'
            : body.tiers.length === 2
              ? 'Nadstawka'
              : `Nadstawka ${level}`;
      return [{ layout, bounds, opening, code, label, front, overlaps }];
    });
}
