import { describe, expect, it } from 'vitest';
import { distributeEvenly, largestRemainder } from './distribute';

describe('largestRemainder — podział metodą największych reszt', () => {
  it('dzieli równo, gdy się da', () => {
    expect(largestRemainder(1564, [1, 1], 1)).toEqual([782, 782]);
  });

  it('nadwyżkę całych milimetrów daje pierwszym częściom przy remisie', () => {
    expect(largestRemainder(1000, [1, 1, 1], 1)).toEqual([334, 333, 333]);
  });

  it('respektuje wagi', () => {
    expect(largestRemainder(1000, [2, 1, 1], 1)).toEqual([500, 250, 250]);
    expect(largestRemainder(100, [1, 2], 1)).toEqual([33, 67]);
  });

  it('resztę mniejszą od kroku oddaje części z największym niedoborem (płyta 18,2 mm)', () => {
    // światło 1600 − 2 · 18,2 = 1563,6; ideał 781,8 + 781,8
    expect(largestRemainder(1563.6, [1, 1], 1)).toEqual([782, 781.6]);
  });

  it('obsługuje krok 0,5 mm', () => {
    expect(largestRemainder(1001, [1, 1, 1, 1], 0.5)).toEqual([250.5, 250.5, 250, 250]);
  });

  it('część z wagą 0 dostaje 0', () => {
    expect(largestRemainder(500, [1, 0, 1], 1)).toEqual([250, 0, 250]);
  });

  it('suma 0 daje same zera', () => {
    expect(largestRemainder(0, [1, 1], 1)).toEqual([0, 0]);
  });

  it('odrzuca niepoprawne dane', () => {
    expect(() => largestRemainder(-1, [1], 1)).toThrow(RangeError);
    expect(() => largestRemainder(10, [], 1)).toThrow(RangeError);
    expect(() => largestRemainder(10, [0, 0], 1)).toThrow(RangeError);
    expect(() => largestRemainder(10, [1, -1], 1)).toThrow(RangeError);
    expect(() => largestRemainder(10, [1], 0)).toThrow(RangeError);
  });
});

describe('distributeEvenly', () => {
  it('dzieli na n równych części', () => {
    expect(distributeEvenly(2400, 3, 1)).toEqual([800, 800, 800]);
    expect(distributeEvenly(10, 3, 1)).toEqual([4, 3, 3]);
  });

  it('odrzuca n < 1', () => {
    expect(() => distributeEvenly(10, 0, 1)).toThrow(RangeError);
  });
});
