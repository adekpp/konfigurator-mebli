import type { DeriveDrawerSystem } from '@/core/catalog/types';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';

/** Wymiar wewnętrzny skrzynki liczymy od płaszczyzn przykręcania prowadnic. */
export const deriveUndermountDrawer: DeriveDrawerSystem = (input, system) => {
  if (!system.undermount) return { ok: false, reason: 'unknownSystem' };
  const { openingWidth, usableDepth, height, sideThickness, bottomThickness, nl, precision } = input;
  const spec = system.undermount;
  if ([openingWidth, usableDepth, height, sideThickness, bottomThickness].some((v) => !Number.isFinite(v) || v <= 0))
    return { ok: false, reason: 'dimensions' };
  if (sideThickness > spec.maxSideThickness + EPS || bottomThickness < 16)
    return { ok: false, reason: 'undermountMaterials' };

  // Prześwit służy do chwytu wewnętrznego albo montażu uchwytu ponad czołem skrzynki.
  const clearance = Math.max(spec.topClearance, 35);
  const sideHeight = q(height - clearance, precision, 'down');
  if (sideHeight < spec.bottomRecess + spec.minHeightAboveBottom - EPS) return { ok: false, reason: 'height' };

  const supported = nl === 'auto' ? system.variants : system.variants.filter((variant) => variant.nl === nl);
  if (!supported.length) return { ok: false, reason: 'length' };
  const depthReserve = system.minRearClearance + (input.placement === 'external' ? 0 : spec.insetDepthExtra);
  const runner = supported
    .filter((variant) => variant.nl + depthReserve <= usableDepth + EPS)
    .sort((a, b) => b.nl - a.nl)[0];
  if (!runner) return { ok: false, reason: 'depth' };

  const endMax = openingWidth - spec.insideWidthDeduction;
  const endMin = Math.max(spec.minInsideWidth, endMax - spec.widthTolerance);
  if (endMax < spec.minInsideWidth - EPS) return { ok: false, reason: 'widthNarrow' };
  const endWidth = q(endMax, precision, 'down');
  if (endWidth < endMin - EPS) return { ok: false, reason: 'precision' };
  const boxWidth = endWidth + 2 * sideThickness;
  const sideClearance = (openingWidth - boxWidth) / 2;
  const boxDepth = runner.nl - spec.boxDepthDeduction;
  const bottomDepth = boxDepth - 2 * sideThickness;
  if (sideClearance <= 0 || bottomDepth <= 0) return { ok: false, reason: 'dimensions' };

  return {
    ok: true,
    nl: runner.nl,
    runnerItemId: runner.itemId,
    boxWidth,
    sideClearance,
    sideHeight,
    endWidth,
    endLimits: { min: endMin, max: endMax },
    bottomWidth: endWidth,
    bottomDepth,
    undermount: { boxDepth, screwOffsets: runner.screwOffsets },
  };
};
