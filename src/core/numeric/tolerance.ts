/**
 * Tolerancje porównań geometrycznych w milimetrach (ADR 0003).
 */

/** Równość liczb (błędy zmiennoprzecinkowe). */
export const EPS = 1e-6;

/** Szczelina do tej wartości jest traktowana jako styk dwóch formatek (np. przy szukaniu złączy). */
export const CONTACT_TOL = 1.0;

/** Przenikanie formatek większe niż ta wartość jest błędem geometrii. */
export const OVERLAP_TOL = 0.05;

/** `a ≈ b` z tolerancją `eps`. */
export function approxEq(a: number, b: number, eps: number = EPS): boolean {
  return Math.abs(a - b) <= eps;
}
