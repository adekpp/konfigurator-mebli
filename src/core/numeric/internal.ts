/** Wspólne helpery modułu liczb — nie importować spoza `src/core/numeric`. */

/** Liczba miejsc dziesiętnych kroku (1 → 0, 0,5 → 1, 0,1 → 1, 0,01 → 2). */
export function stepDecimals(step: number): number {
  for (let d = 0; d <= 10; d++) {
    const scaled = step * 10 ** d;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return d;
  }
  return 10;
}

/** `k · step` bez szumu zmiennoprzecinkowego (0,1 · 3 → 0,3, nie 0,30000000000000004); −0 → 0. */
export function clean(k: number, step: number): number {
  const factor = 10 ** stepDecimals(step);
  const value = Math.round(k * step * factor) / factor;
  return value === 0 ? 0 : value;
}
