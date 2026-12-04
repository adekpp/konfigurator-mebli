import { describe, expect, it } from 'vitest';
import { countOf, decodeErrorMessage, editRefusalMessage, formatMm, formatNumber, pl, plural } from './pl';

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

describe('komunikaty edycji i odczytu pliku', () => {
  it.each([
    [2, 5, 'Podaj 2 rozmiary (podano 5).'],
    [5, 2, 'Podaj 5 rozmiarów (podano 2).'],
  ])('sizesCountMismatch: oczekiwano %d', (expected, actual, message) => {
    expect(editRefusalMessage({ code: 'sizesCountMismatch', params: { expected, actual } })).toBe(message);
  });

  it('komunikat zależy od osi podziału', () => {
    expect(editRefusalMessage({ code: 'dividerKindMismatch', params: { kind: 'adjShelf', axis: 'x' } })).toBe(
      'Kolumny rozdziela przegroda (albo dzielnik wirtualny), nie półka.',
    );
  });

  it('numeruje zakładki i dzielniki od 1', () => {
    expect(editRefusalMessage({ code: 'anchorTaken', params: { index: 0 } })).toBe(
      'Do zakładki 1 jest już przypięta przegroda.',
    );
  });

  it('błąd pliku podaje ścieżki uszkodzonych pól', () => {
    expect(
      decodeErrorMessage({
        kind: 'invalidProject',
        issues: [{ path: 'units[0].dims.w', message: 'Wartość musi być ≥ 100' }],
      }),
    ).toEqual({ title: 'Plik projektu jest uszkodzony.', details: ['units[0].dims.w: Wartość musi być ≥ 100'] });
  });
});

describe('teksty arkusza kalibracyjnego PDF', () => {
  const t = pl.pdf.calibration;

  it('podają wymiary z jednostką oddzieloną spacją niełamiącą', () => {
    expect(t.squareCheck(50)).toBe(`Sprawdź: po wydruku w skali 100% bok kwadratu ma 50${NBSP}mm`);
    expect(t.squareLabel(50)).toBe(`50 × 50${NBSP}mm`);
    expect(t.rulerCaption(100, 10)).toBe(`Linijka kontrolna 100${NBSP}mm, podziałka co 10${NBSP}mm`);
  });
});
