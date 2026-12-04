import { clean } from './internal';

/**
 * Dzieli `total` na części proporcjonalne do `weights` metodą największych reszt (ADR 0003: rozmiary flex).
 *
 * Gwarancje:
 * - suma części jest równa `total` (z dokładnością zmiennoprzecinkową),
 * - każda część jest wielokrotnością `step`, z wyjątkiem co najwyżej jednej, która przejmuje resztę mniejszą
 *   od kroku, gdy `total` nie jest wielokrotnością `step` (np. światło 1563,6 mm przy płycie 18,2 mm),
 * - każda część różni się od ideału (`total · w / Σw`) o mniej niż `step`,
 * - wynik jest deterministyczny: remisy rozstrzyga niższy indeks.
 */
export function largestRemainder(total: number, weights: readonly number[], step: number): number[] {
  if (!Number.isFinite(total) || total < 0) {
    throw new RangeError(`largestRemainder: suma musi być nieujemna (otrzymano ${total})`);
  }
  if (!(step > 0)) throw new RangeError(`largestRemainder: krok musi być dodatni (otrzymano ${step})`);
  if (weights.length === 0) throw new RangeError('largestRemainder: brak wag');
  if (weights.some((w) => !Number.isFinite(w) || w < 0)) {
    throw new RangeError('largestRemainder: wagi muszą być nieujemne');
  }
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (!(weightSum > 0)) throw new RangeError('largestRemainder: suma wag musi być dodatnia');

  const units = total / step;
  const wholeUnits = Math.floor(units + 1e-9);
  const ideal = weights.map((w) => (units * w) / weightSum);
  const counts = ideal.map((x) => Math.floor(x + 1e-9));

  // Rozdziel brakujące całe kroki według największych reszt (remis → niższy indeks).
  let missing = wholeUnits - counts.reduce((a, b) => a + b, 0);
  const byRemainder = ideal
    .map((x, i) => ({ i, rem: x - (counts[i] ?? 0) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of byRemainder) {
    if (missing <= 0) break;
    counts[i] = (counts[i] ?? 0) + 1;
    missing--;
  }

  const parts = counts.map((c) => clean(c, step));

  // Reszta mniejsza od kroku trafia do części z największym niedoborem względem ideału.
  const assigned = parts.reduce((a, b) => a + b, 0);
  const residue = total - assigned;
  if (residue > 1e-9) {
    let best = 0;
    let bestDeficit = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < parts.length; i++) {
      const deficit = (ideal[i] ?? 0) * step - (parts[i] ?? 0);
      if (deficit > bestDeficit + 1e-12) {
        best = i;
        bestDeficit = deficit;
      }
    }
    const others = parts.reduce((a, b, i) => (i === best ? a : a + b), 0);
    // Zaokrąglenie do 1e-9 mm usuwa szum odejmowania (1563,6 − 782 = 781,5999999999999 → 781,6).
    parts[best] = Math.round((total - others) * 1e9) / 1e9;
  }
  return parts;
}

/** Podział na `n` równych części (z wielokrotnościami `step`). */
export function distributeEvenly(total: number, n: number, step: number): number[] {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`distributeEvenly: n musi być ≥ 1 (otrzymano ${n})`);
  return largestRemainder(
    total,
    Array.from({ length: n }, () => 1),
    step,
  );
}
