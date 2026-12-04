import type { Precision } from '@/core/model/cuttingService';
import type { FurnitureUnit, Size } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { approxEq } from '@/core/numeric/tolerance';
import type { CarcassModule, Diagnostic } from '../types';
import { solveSplitAxis } from './axis';

export function solveModuleSpans(sizes: readonly Size[], extent: number, precision: Precision) {
  return solveSplitAxis({
    start: 0,
    end: extent,
    precision,
    sizes,
    dividers: sizes.slice(1).map(() => ({ thickness: 0 })),
  });
}

/** Sąsiadujące moduły mają własne ściany. Żaden dodatkowy dzielnik nie zabiera miejsca z ich obwiedni. */
export function solveModules(unit: FurnitureUnit, precision: Precision, xOffset = 0) {
  const modules: CarcassModule[] = [];
  const diagnostics: Diagnostic[] = [];
  function spans(sizes: readonly Size[], extent: number, axis: 'width' | 'height', nodeId: string) {
    const split = solveModuleSpans(sizes, extent, precision);
    if (split.ok) return split.children;
    const key = `carcass.${axis}Split`;
    diagnostics.push({
      ruleId: key,
      key,
      severity: 'error',
      params: { reason: split.reason, extent, fixed: sizes.reduce((n, size) => n + ('mm' in size ? size.mm : 0), 0) },
      targets: { nodes: [nodeId] },
    });
    return [];
  }
  const columns = spans(
    unit.bodies.map((body) => body.width),
    unit.dims.w,
    'width',
    unit.id,
  );
  for (const [bodyIndex, column] of columns.entries()) {
    const body = unit.bodies[bodyIndex];
    if (!body) continue;
    const levels = spans(
      body.tiers.map((tier) => tier.height),
      unit.dims.h,
      'height',
      body.id,
    );
    for (const [tierIndex, level] of levels.entries()) {
      const tier = body.tiers[tierIndex];
      if (!tier) continue;
      const height = level.end - level.start;
      // Długość bocznej płyty odpowiada pełnej wysokości modułu. Zaokrąglenie zmieniłoby podparcie nadstawki.
      if (!approxEq(q(height, precision), height)) {
        diagnostics.push({
          ruleId: 'carcass.heightPrecision',
          key: 'carcass.heightPrecision',
          severity: 'error',
          params: { height, precision },
          targets: { nodes: [tier.id] },
        });
        continue;
      }
      modules.push({
        unitId: unit.id,
        bodyId: body.id,
        tierId: tier.id,
        bodyIndex,
        tierIndex,
        partPrefix: `${unit.id}/${body.id}.${tier.id}`,
        bounds: {
          min: { x: xOffset + column.start, y: level.start, z: 0 },
          max: { x: xOffset + column.end, y: level.end, z: unit.dims.d },
        },
      });
    }
  }
  return { modules, diagnostics };
}
