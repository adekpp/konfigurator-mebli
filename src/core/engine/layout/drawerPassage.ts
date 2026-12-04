import type { SlidingFrontLayout } from '../types';

interface Span {
  readonly start: number;
  readonly end: number;
}

/**
 * Najszersze dostępne przejście dla czoła szuflady przy jednym ustawieniu drzwi.
 * Skrzydła w tym samym torze zachowują kolejność i nie mogą na siebie najeżdżać.
 * Dla każdej liczby skrzydeł zaparkowanych po lewej pozostałe dosuwamy do prawej.
 */
export function drawerPassage(cell: Span, front?: Pick<SlidingFrontLayout, 'opening' | 'leaves'>): Span | undefined {
  if (!front) return cell.end > cell.start ? cell : undefined;
  let candidates = [cell];
  for (const lane of Map.groupBy(front.leaves, (leaf) => leaf.channel).values()) {
    const widths = lane.toSorted((a, b) => a.x0 - b.x0).map((leaf) => leaf.x1 - leaf.x0);
    let left = front.opening.x0;
    let right = front.opening.x1 - widths.reduce((total, width) => total + width, 0);
    const next: Span[] = [];
    for (let split = 0; split <= widths.length; split++) {
      for (const span of candidates) {
        const start = Math.max(left, span.start);
        const end = Math.min(right, span.end);
        if (end > start) next.push({ start, end });
      }
      const width = widths[split] ?? 0;
      left += width;
      right += width;
    }
    candidates = next;
  }
  // Rozłączne konfiguracje nigdy nie łączą się w jeden pozorny, szerszy otwór.
  return candidates.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start)[0];
}
