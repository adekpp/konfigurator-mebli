interface StockBar<T> {
  length: number;
  remainder: number;
  sawCuts: number;
  cuts: { part: T; start: number }[];
}

const EPS = 1e-8;

/** Od fabrycznego końca sztangi. Dokładne dopasowanie wykorzystuje pozostały odcinek bez cięcia. */
function fillBar<T extends { length: number }>(length: number, pending: readonly T[], kerf: number) {
  const bar: StockBar<T> = { length, remainder: length, sawCuts: 0, cuts: [] };
  const rest: T[] = [];
  let used = 0;
  for (const part of pending) {
    const spare = bar.remainder - part.length;
    if (spare < -EPS) {
      rest.push(part);
      continue;
    }
    bar.cuts.push({ part, start: length - bar.remainder });
    used += part.length;
    if (spare > EPS) bar.sawCuts++;
    // Ostatnie cięcie też zużywa rzaz. Kiedy zostaje mniej materiału niż szerokość piły,
    // rzaz zabiera całą resztę, a część piły przechodzi poza koniec sztangi.
    bar.remainder = spare <= EPS ? 0 : Math.max(0, spare - kerf);
  }
  return { bar, rest, used };
}

/**
 * Jeden rodzaj materiału na wywołanie. Dla najdłuższej oczekującej sztuki porównujemy dostępne długości
 * handlowe. Wybieramy największy udział użytecznej długości, a przy remisie krótszą sztangę.
 */
export function planLinearStock<T extends { length: number }>(
  cuts: readonly T[],
  stockLengths: readonly number[],
  kerf: number,
): { bars: StockBar<T>[]; unplaced: T[] } {
  const lengths = [...new Set(stockLengths.filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b);
  const longest = lengths.at(-1);
  if (longest === undefined || !Number.isFinite(kerf) || kerf < 0) return { bars: [], unplaced: [...cuts] };
  let pending: T[] = [];
  const bars: StockBar<T>[] = [];
  const unplaced: T[] = [];
  for (const cut of cuts) {
    if (Number.isFinite(cut.length) && cut.length > 0 && cut.length <= longest + EPS) pending.push(cut);
    else unplaced.push(cut);
  }
  pending.sort((a, b) => b.length - a.length);
  while (pending.length > 0) {
    const first = pending[0];
    if (!first) break;
    let best: ReturnType<typeof fillBar<T>> | undefined;
    for (const length of lengths) {
      if (first.length > length + EPS) continue;
      const candidate = fillBar(length, pending, kerf);
      if (!best || candidate.used / length > best.used / best.bar.length) best = candidate;
    }
    // Najdłuższa długość handlowa z definicji mieści pierwsze cięcie.
    if (!best) throw new Error('Nie udało się dobrać sztangi dla mieszczącego się odcinka.');
    bars.push(best.bar);
    pending = best.rest;
  }
  return { bars, unplaced };
}
