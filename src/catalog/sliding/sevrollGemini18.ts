import { selectStock } from '@/core/catalog/stock';
import type { SlidingDoorSystem, SlidingTrack } from '@/core/catalog/types';
import { MAX_MM } from '@/core/model/schema';
import { q } from '@/core/numeric/round';

/**
 * Instrukcja Sevroll Gemini 18 „Linia Fiona i Oaza”, s. 2.
 * https://demos-trade.sk/product-file/download/55390#page=2
 * „Linia” oznacza grupę profili. Fiona ma zakładkę 17 mm, Oaza 31 mm.
 * Focus II C ma zakładkę 29 mm, instrukcja „Linia Factor, Focus II”, s. 2.
 * https://sevroll.com/wp-content/uploads/2026/05/Instrukcja-montazu-Gemini-18_Linia-Factor-Focus-II.pdf#page=2
 */
const overlapByHandle = new Map([
  ['gemini-18-uchwyt-linia', 17],
  ['gemini-18-uchwyt-oaza', 31],
  ['gemini-focus-ii-uchwyt', 29],
]);
const SIDE_GAPS = 3;
const FILLING_WIDTH_OFFSET = 7;
const FILLING_HEIGHT_OFFSET = 2;
// Plan wdrożenia i wzorce R1a/R1b, §4. Odstęp wyposażenia od strefy torów.
const INTERIOR_GAP = 15;

function screwPositions(length: number, endOffset: number, maxPitch: number): number[] {
  const span = length - 2 * endOffset;
  if (span < 0) return [];
  const intervals = Math.ceil(span / maxPitch);
  if (intervals === 0) return [endOffset];
  return Array.from({ length: intervals + 1 }, (_, index) => endOffset + (index * span) / intervals);
}

export const deriveSevrollGemini18: SlidingDoorSystem['derive'] = (input, { system, trackStock }) => {
  const { s, h, n: requestedCount, softClose, precision = 1 } = input;
  if (softClose && system.supportsSoftClose === false) return undefined;
  if (!Number.isFinite(s) || s <= SIDE_GAPS || s > MAX_MM || !Number.isFinite(h) || h > MAX_MM) return undefined;
  const n = requestedCount === 'auto' ? Math.max(2, Math.ceil(s / 1000)) : requestedCount;
  if (!Number.isSafeInteger(n) || n < 2) return undefined;

  const overlap = overlapByHandle.get(system.handleItemId);
  if (overlap === undefined || !system.bottomRail) return undefined;
  const totalOverlap = (n - 1) * overlap;
  const rawW = (s - SIDE_GAPS + totalOverlap) / n;
  // Decyzja dla przełącznika `softClose`: wysokość dla Top SV lub Central SV. Mini SV zachowuje 42 mm.
  const rawH = h - (softClose ? 44 : 42);
  const leafW = q(rawW, precision, 'down');
  const leafH = q(rawH, precision, 'down');
  const railLength = q(rawW - system.bottomRail.widthDeduction, precision, 'down');
  const pitch = leafW - overlap;
  if (railLength <= 0 || leafH <= FILLING_HEIGHT_OFFSET || pitch <= 0 || (n > 2 && 2 * pitch < leafW)) return undefined;

  const covered = n * leafW - totalOverlap;
  const gap = (s - covered) / 2;
  const channels = Array.from({ length: n }, (_, index) => index % 2);
  const leaves = channels.map((channel, index) => {
    const x0 = gap + index * pitch;
    return { x0, x1: x0 + leafW, channel };
  });
  const overlapCentres = leaves.slice(1).map(({ x0 }) => x0 + overlap / 2);
  const screws = system.trackScrews;
  const tracks: SlidingTrack[] = [
    {
      position: 'top',
      itemId: system.topTrackItemId,
      length: s,
      stockLength: selectStock(s, trackStock.top),
      ...(screws && { screwItemId: screws.itemId }),
      screws: screws ? screwPositions(s, screws.endOffset, screws.pitchTop) : [],
    },
    {
      position: 'bottom',
      itemId: system.bottomTrackItemId,
      length: s,
      stockLength: selectStock(s, trackStock.bottom),
      ...(screws && { screwItemId: screws.itemId }),
      screws: screws ? screwPositions(s, screws.endOffset, screws.pitchBottom) : [],
    },
  ];

  return {
    n,
    leafW,
    leafH,
    leafT: system.fillingT,
    ...(softClose ? { softCloseName: 'Top SV lub Central SV' } : {}),
    channels,
    leaves,
    overlapCentres,
    frontClearance: system.trackZone + INTERIOR_GAP,
    aboveCarcass: system.aboveCarcass,
    tracks,
    bottomRail: { itemId: system.bottomRail.itemId, length: railLength },
    filling: {
      h: q(rawH - FILLING_HEIGHT_OFFSET, precision, 'down'),
      w: q(rawW - FILLING_WIDTH_OFFSET, precision, 'down'),
    },
  };
};
