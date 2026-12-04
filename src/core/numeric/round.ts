/**
 * Zaokrąglanie wymiarów (ADR 0003): dokładnie raz, przy tworzeniu formatki, z krokiem równym dokładności
 * profilu hurtowni (domyślnie 1 mm).
 */
import { clean } from './internal';

export type RoundMode = 'down' | 'up' | 'nearest';

/**
 * Wartości bliższe wielokrotności kroku niż ten ułamek kroku traktujemy jako dokładne
 * (np. 788,9999999999 przy kroku 1 mm to 789, a nie 788 przy zaokrąglaniu w dół).
 */
const SNAP = 1e-9;

/**
 * Zaokrągla `v` do wielokrotności `step`.
 *
 * - `down` / `up` — w dół / w górę (formatki wpasowywane i fronty: w dół, żeby szczeliny nie spadły poniżej minimum),
 * - `nearest` — do najbliższej; połówki od zera (symetrycznie: `q(−v) = −q(v)`).
 *
 * Odporne na błędy zmiennoprzecinkowe: wartości odległe od wielokrotności kroku o mniej niż 1e-9 kroku
 * są traktowane jako ta wielokrotność.
 */
export function q(v: number, step: number, mode: RoundMode = 'nearest'): number {
  if (!Number.isFinite(v)) throw new RangeError(`q: wartość musi być skończona (otrzymano ${v})`);
  if (!(step > 0) || !Number.isFinite(step)) throw new RangeError(`q: krok musi być dodatni (otrzymano ${step})`);

  const r = v / step;
  const nearestInt = Math.round(r);
  if (Math.abs(r - nearestInt) <= SNAP) return clean(nearestInt, step);

  let k: number;
  switch (mode) {
    case 'down':
      k = Math.floor(r);
      break;
    case 'up':
      k = Math.ceil(r);
      break;
    case 'nearest':
      k = Math.sign(r) * Math.round(Math.abs(r));
      break;
  }
  return clean(k, step);
}

/** Czy `v` jest wielokrotnością `step` (z tolerancją jak w `q`). */
export function isMultipleOf(v: number, step: number): boolean {
  const r = v / step;
  return Math.abs(r - Math.round(r)) <= SNAP;
}
