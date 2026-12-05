import type { DeriveDrawerSystem } from '@/core/catalog/types';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';

// Rozwiązanie konstrukcyjne dla skrzynki z przybitym dnem i chwytem nad czołem (docs/fixtures/gtv-h45-prestige.md).
const PROJECT_REAR_CLEARANCE = 10;
const HAND_CLEARANCE = 35;
const BOTTOM_INSET = 1;

export const deriveGtvH45Prestige: DeriveDrawerSystem = (input, system) => {
  if (system.metal || system.undermount) return { ok: false, reason: 'unknownSystem' };
  const { openingWidth, usableDepth, height, sideThickness, bottomThickness, nl, precision } = input;
  if ([openingWidth, usableDepth, height, sideThickness, bottomThickness].some((v) => !Number.isFinite(v) || v <= 0))
    return { ok: false, reason: 'dimensions' };

  const sideHeight = q(height - HAND_CLEARANCE - bottomThickness, precision, 'down');
  if (sideHeight < system.profileHeight - EPS) return { ok: false, reason: 'height' };

  const variants = nl === 'auto' ? system.variants : system.variants.filter((v) => v.nl === nl);
  if (variants.length === 0) return { ok: false, reason: 'length' };
  const rearClearance = Math.max(system.minRearClearance, PROJECT_REAR_CLEARANCE);
  const runner = variants.filter((v) => v.nl + rearClearance <= usableDepth + EPS).sort((a, b) => b.nl - a.nl)[0];
  if (!runner) return { ok: false, reason: 'depth' };
  if (sideThickness <= BOTTOM_INSET || 2 * sideThickness >= runner.nl) return { ok: false, reason: 'dimensions' };

  // Czoło i tył mieszczą się między bokami. Rysunek GTV dopuszcza ±0,2 mm dla każdej z dwóch prowadnic.
  const nominalBoxWidth = openingWidth - 2 * system.sideClearance;
  const nominalEndWidth = nominalBoxWidth - 2 * sideThickness;
  if (nominalEndWidth <= 0) return { ok: false, reason: 'widthNarrow' };
  if (nominalBoxWidth - 2 * system.sideTolerance > runner.nl + EPS) {
    const automatic = nl === 'auto' ? undefined : deriveGtvH45Prestige({ ...input, nl: 'auto' }, system);
    return {
      ok: false,
      reason: 'width',
      runnerLength: runner.nl,
      ...(automatic?.ok && { automaticLength: automatic.nl }),
    };
  }

  // Najbliższy dostępny wymiar, jednocześnie ograniczony warunkiem SKW ≤ NL.
  const maxEndWidth = q(runner.nl - 2 * sideThickness, precision, 'down');
  const endWidth = Math.min(q(nominalEndWidth, precision), maxEndWidth);
  const boxWidth = endWidth + 2 * sideThickness;
  const sideClearance = (openingWidth - boxWidth) / 2;
  if (endWidth <= 0 || Math.abs(sideClearance - system.sideClearance) > system.sideTolerance + EPS)
    return { ok: false, reason: 'precision' };

  return {
    ok: true,
    nl: runner.nl,
    runnerItemId: runner.itemId,
    boxWidth,
    sideClearance,
    sideHeight,
    endWidth,
    endLimits: {
      min: nominalEndWidth - 2 * system.sideTolerance,
      max: Math.min(runner.nl - 2 * sideThickness, nominalEndWidth + 2 * system.sideTolerance),
    },
    bottomWidth: q(boxWidth - 2 * BOTTOM_INSET, precision, 'down'),
    bottomDepth: q(runner.nl - 2 * BOTTOM_INSET, precision, 'down'),
  };
};
