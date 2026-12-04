import type { SlidingDoorSystem } from '@/core/catalog/types';
import { MAX_MM } from '@/core/model/schema';
import { q } from '@/core/numeric/round';

/**
 * Instrukcja Sevroll Gemini 18 „Linia Fiona i Oaza”, s. 2, wariant Fiona.
 * https://demos-trade.sk/product-file/download/55390#page=2
 * „Linia” oznacza grupę profili. Fiona ma zakładkę 17 mm, Oaza 31 mm.
 */
const OVERLAP = 17;
const SIDE_GAPS = 3;
const FILLING_WIDTH_OFFSET = 7;
const FILLING_HEIGHT_OFFSET = 2;

export const deriveSevrollGemini18: SlidingDoorSystem['derive'] = ({ s, h, n, softClose, precision = 1 }) => {
  if (!Number.isFinite(s) || s <= SIDE_GAPS || s > MAX_MM || !Number.isFinite(h) || h > MAX_MM) return undefined;
  if (!Number.isSafeInteger(n) || n < 2) return undefined;

  const totalOverlap = (n - 1) * OVERLAP;
  const rawW = (s - SIDE_GAPS + totalOverlap) / n;
  // Decyzja dla przełącznika `softClose`: wysokość dla Top SV lub Central SV. Mini SV zachowuje 42 mm.
  const rawH = h - (softClose ? 44 : 42);
  const leafW = q(rawW, precision, 'down');
  const leafH = q(rawH, precision, 'down');
  const pitch = leafW - OVERLAP;
  if (leafH <= FILLING_HEIGHT_OFFSET || pitch <= 0 || (n > 2 && 2 * pitch < leafW)) return undefined;

  const covered = n * leafW - totalOverlap;
  const gap = (s - covered) / 2;
  const leaves = Array.from({ length: n }, (_, index) => {
    const x0 = gap + index * pitch;
    return { x0, x1: x0 + leafW, channel: index % 2 };
  });
  const overlapCentres = leaves.slice(1).map(({ x0 }) => x0 + OVERLAP / 2);

  return {
    leafW,
    leafH,
    leaves,
    overlapCentres,
    filling: {
      h: q(rawH - FILLING_HEIGHT_OFFSET, precision, 'down'),
      w: q(rawW - FILLING_WIDTH_OFFSET, precision, 'down'),
    },
  };
};
