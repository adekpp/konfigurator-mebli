import type { SlidingDoorSystem, SlidingTrack } from '@/core/catalog/types';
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
// Plan wdrożenia i wzorce R1a/R1b, §4. Odstęp wyposażenia od strefy torów.
const INTERIOR_GAP = 15;

function selectStock(length: number, stock: readonly number[]): number | undefined {
  let selected: number | undefined;
  for (const candidate of stock) {
    if (candidate >= length && (selected === undefined || candidate < selected)) selected = candidate;
  }
  return selected;
}

function screwPositions(length: number, endOffset: number, maxPitch: number): number[] {
  const span = length - 2 * endOffset;
  if (span < 0) return [];
  const intervals = Math.ceil(span / maxPitch);
  if (intervals === 0) return [endOffset];
  return Array.from({ length: intervals + 1 }, (_, index) => endOffset + (index * span) / intervals);
}

export const deriveSevrollGemini18: SlidingDoorSystem['derive'] = (input, { system, trackStock }) => {
  const { s, h, n: requestedCount, softClose, precision = 1 } = input;
  if (!Number.isFinite(s) || s <= SIDE_GAPS || s > MAX_MM || !Number.isFinite(h) || h > MAX_MM) return undefined;
  const n = requestedCount === 'auto' ? Math.max(2, Math.ceil(s / 1000)) : requestedCount;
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
  const channels = Array.from({ length: n }, (_, index) => index % 2);
  const leaves = channels.map((channel, index) => {
    const x0 = gap + index * pitch;
    return { x0, x1: x0 + leafW, channel };
  });
  const overlapCentres = leaves.slice(1).map(({ x0 }) => x0 + OVERLAP / 2);
  const { endOffset, pitchTop, pitchBottom, itemId: screwItemId } = system.trackScrews;
  const tracks: SlidingTrack[] = [
    {
      position: 'top',
      itemId: system.topTrackItemId,
      length: s,
      stockLength: selectStock(s, trackStock.top),
      screwItemId,
      screws: screwPositions(s, endOffset, pitchTop),
    },
    {
      position: 'bottom',
      itemId: system.bottomTrackItemId,
      length: s,
      stockLength: selectStock(s, trackStock.bottom),
      screwItemId,
      screws: screwPositions(s, endOffset, pitchBottom),
    },
  ];

  return {
    n,
    leafW,
    leafH,
    leafT: system.fillingT,
    channels,
    leaves,
    overlapCentres,
    frontClearance: system.trackZone + INTERIOR_GAP,
    aboveCarcass: system.aboveCarcass,
    tracks,
    filling: {
      h: q(rawH - FILLING_HEIGHT_OFFSET, precision, 'down'),
      w: q(rawW - FILLING_WIDTH_OFFSET, precision, 'down'),
    },
  };
};
