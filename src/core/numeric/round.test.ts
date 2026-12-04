import { describe, expect, it } from 'vitest';
import { isMultipleOf, q } from './round';
import { approxEq } from './tolerance';

describe('q — zaokrąglanie do kroku (ADR 0003)', () => {
  it.each([
    // [v, step, mode, wynik]
    [788.9999999999, 1, 'down', 789], // szum zmiennoprzecinkowy nie obniża wymiaru o 1 mm
    [789.0000000001, 1, 'up', 789],
    [788.6, 1, 'down', 788], // formatka wpasowywana: w dół
    [788.4, 1, 'up', 789],
    [789.4, 1, 'nearest', 789],
    [789.5, 1, 'nearest', 790],
    [-0.5, 1, 'nearest', -1], // połówki od zera
    [0.30000000000000004, 0.1, 'nearest', 0.3],
    [781.84, 0.5, 'down', 781.5],
    [781.84, 0.1, 'nearest', 781.8],
    [1563.6, 1, 'down', 1563],
    [0, 1, 'down', 0],
  ] as const)('q(%d, %d, %s) = %d', (v, step, mode, expected) => {
    expect(q(v, step, mode)).toBe(expected);
  });

  it('domyślnie zaokrągla do najbliższej', () => {
    expect(q(12.6, 1)).toBe(13);
  });

  it('nie zwraca −0', () => {
    expect(Object.is(q(-0.2, 1, 'nearest'), 0)).toBe(true);
  });

  it('odrzuca niepoprawny krok i wartości nieskończone', () => {
    expect(() => q(10, 0)).toThrow(RangeError);
    expect(() => q(10, -1)).toThrow(RangeError);
    expect(() => q(Number.NaN, 1)).toThrow(RangeError);
    expect(() => q(Number.POSITIVE_INFINITY, 1)).toThrow(RangeError);
  });
});

describe('isMultipleOf i approxEq', () => {
  it('rozpoznaje wielokrotności mimo szumu', () => {
    expect(isMultipleOf(0.30000000000000004, 0.1)).toBe(true);
    expect(isMultipleOf(781.5, 0.5)).toBe(true);
    expect(isMultipleOf(781.6, 0.5)).toBe(false);
  });

  it('approxEq używa tolerancji 1e-6', () => {
    expect(approxEq(1, 1 + 5e-7)).toBe(true);
    expect(approxEq(1, 1 + 2e-6)).toBe(false);
  });
});
