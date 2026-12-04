import type { DeriveDrawerSystem } from '@/core/catalog/types';
import { isMultipleOf, q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';

/** Katalog Blum 2024/25, s. 298–299 i 302–303. Front bez wpustu z uchwytem ZIF.80M5. */
export const deriveBlumAntaro: DeriveDrawerSystem = (input, system) => {
  if (!system.metal) return { ok: false, reason: 'unknownSystem' };
  const { openingWidth: lw, usableDepth, height, sideThickness, bottomThickness, nl, precision } = input;
  if (![lw, usableDepth, height, sideThickness, bottomThickness].every((v) => Number.isFinite(v) && v > 0))
    return { ok: false, reason: 'dimensions' };
  if (Math.abs(sideThickness - 16) > EPS || Math.abs(bottomThickness - 16) > EPS)
    return { ok: false, reason: 'metalMaterials' };
  const external = input.placement === 'external';
  const minSlot = external ? (system.metal.heightClass === 'M' ? 98.5 : 130.5) : system.metal.minSlot;
  if (height + EPS < minSlot) return { ok: false, reason: 'height' };
  const variants = system.variants.filter((v) => nl === 'auto' || v.nl === nl);
  if (!variants.length) return { ok: false, reason: 'length' };
  const runner = variants
    .filter((v) => v.nl + system.minRearClearance <= usableDepth + EPS)
    .sort((a, b) => b.nl - a.nl)[0];
  if (!runner) return { ok: false, reason: 'depth' };
  const frontLength = q(lw - 132, precision, 'down');
  if (lw <= 87 || (!external && (frontLength <= 0 || lw - 132 > 1036 + EPS)))
    return { ok: false, reason: 'metalWidth' };
  // Producent podaje nominalne wymiary płyt, bez tolerancji na rozszerzenie/zawężenie całego zestawu.
  if (!isMultipleOf(lw - 75, precision)) return { ok: false, reason: 'precision' };
  return {
    ok: true,
    nl: runner.nl,
    runnerItemId: runner.itemId,
    boxWidth: lw,
    sideClearance: 0,
    sideHeight: system.profileHeight,
    endWidth: q(lw - 87, precision),
    endLimits: { min: lw - 87, max: lw - 87 },
    bottomWidth: q(lw - 75, precision),
    bottomDepth: runner.nl - 24,
    metal: { sides: runner.sides, frontLength, screwOffsets: runner.screwOffsets },
  };
};
