import { describe, expect, it } from 'vitest';
import { countOf, formatMm, formatNumber, pl, plural } from './pl';

const NBSP = ' ';

describe('plural (reguły CLDR dla polskiego)', () => {
  it.each([
    [1, 'formatka'],
    [2, 'formatki'],
    [4, 'formatki'],
    [5, 'formatek'],
    [12, 'formatek'],
    [21, 'formatek'],
    [22, 'formatki'],
    [0, 'formatek'],
    [1.5, 'formatki'],
  ])('%d → %s', (n, expected) => {
    expect(plural(n, pl.units.panels)).toBe(expected);
  });

  it('countOf łączy liczbę z formą', () => {
    expect(countOf(3, pl.units.warnings)).toBe('3 ostrzeżenia');
    expect(countOf(5, pl.units.warnings)).toBe('5 ostrzeżeń');
  });
});

describe('formatowanie liczb i długości', () => {
  it('używa przecinka dziesiętnego', () => {
    expect(formatNumber(0.5)).toBe('0,5');
    expect(formatMm(18.6)).toBe(`18,6${NBSP}mm`);
  });

  it('nie grupuje liczb czterocyfrowych, grupuje od 10 000 (norma polska)', () => {
    expect(formatMm(1564)).toBe(`1564${NBSP}mm`);
    expect(formatNumber(12345)).toBe(`12${NBSP}345`);
  });

  it('obcina do zadanej liczby miejsc po przecinku', () => {
    expect(formatMm(788.96)).toBe(`789${NBSP}mm`);
    expect(formatMm(141.732, 2)).toBe(`141,73${NBSP}mm`);
  });
});
