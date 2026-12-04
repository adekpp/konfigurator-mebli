import type { SlidingFrontLayout } from '../types';

interface Span {
  readonly start: number;
  readonly end: number;
}
type Front = Pick<SlidingFrontLayout, 'opening' | 'leaves'>;

/** Każde skrzydło parkujemy z lewej lub prawej strony bez mijania innych skrzydeł na jego torze. */
export function openingForInsert(cell: Span, front?: Front) {
  if (cell.end <= cell.start) return undefined;
  const offsets = new Map<number, number>();
  if (!front) return { ...cell, offsets };
  const grouped = Map.groupBy(
    front.leaves.map(({ x0, x1, channel }, index) => ({ x0, width: x1 - x0, channel, index })),
    (leaf) => leaf.channel,
  );
  const lanes = Array.from(grouped.values(), (lane) => lane.toSorted((a, b) => a.x0 - b.x0));
  let candidates: (Span & { splits: number[] })[] = [{ ...cell, splits: [] }];
  for (const lane of lanes) {
    let left = front.opening.x0,
      right = front.opening.x1 - lane.reduce((sum, leaf) => sum + leaf.width, 0);
    const next: typeof candidates = [];
    for (let split = 0; split <= lane.length; split++) {
      for (const span of candidates) {
        const start = Math.max(left, span.start),
          end = Math.min(right, span.end);
        if (end > start) next.push({ start, end, splits: [...span.splits, split] });
      }
      const width = lane[split]?.width ?? 0;
      left += width;
      right += width;
    }
    candidates = next;
  }
  const best = candidates.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start)[0];
  if (!best) return undefined;
  for (const [index, lane] of lanes.entries()) {
    const split = best.splits[index] ?? 0;
    let left = front.opening.x0;
    let right = front.opening.x1 - lane.slice(split).reduce((sum, leaf) => sum + leaf.width, 0);
    for (const [i, leaf] of lane.entries()) {
      if (i < split) {
        offsets.set(leaf.index, left - leaf.x0);
        left += leaf.width;
      } else {
        offsets.set(leaf.index, right - leaf.x0);
        right += leaf.width;
      }
    }
  }
  return { start: best.start, end: best.end, offsets };
}

export function drawerPassage(cell: Span, front?: Front): Span | undefined {
  const opening = openingForInsert(cell, front);
  return opening && { start: opening.start, end: opening.end };
}
