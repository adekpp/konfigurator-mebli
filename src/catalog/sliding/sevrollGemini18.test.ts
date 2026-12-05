import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createCatalog } from '@/core/catalog/catalog';
import type { SlidingDeriveInput } from '@/core/catalog/types';
import { defaultCatalog } from '../index';

const SYSTEM_ID = 'sevroll-gemini-18';
const OAZA_ID = 'sevroll-gemini-18-oaza';
const FOCUS_II_ID = 'sevroll-gemini-18-focus-ii';
const derive = (input: SlidingDeriveInput) => defaultCatalog.deriveSlidingSystem(SYSTEM_ID, input);
// Instrukcja Sevroll Gemini 18 „Linia Fiona i Oaza”, s. 2, kolumna Fiona.
// https://demos-trade.sk/product-file/download/55390#page=2

describe('Sevroll Gemini 18, profil Oaza', () => {
  // Instrukcja Sevroll Gemini 18 „Linia Fiona i Oaza”, s. 2, kolumna Oaza i naprzemienny układ 4 skrzydeł.
  // https://www.demos-trade.pl/product-file/download/55390#page=2
  it.each([
    [1564, 2, 796, 789],
    [2364, 3, 807, 800],
    [1564, 4, 413, 406],
    [2364, 5, 497, 490],
  ])('wylicza szerokość skrzydła i płyty w otworze %d mm dla %d skrzydeł', (s, n, leafW, w) => {
    const result = defaultCatalog.deriveSlidingSystem(OAZA_ID, { s, h: 2164, n, softClose: false });
    expect(result).toMatchObject({ n, leafW, leafH: 2122, filling: { h: 2120, w } });
    const [left, right] = result?.leaves ?? [];
    if (!left || !right) throw new Error('Zabrakło skrzydeł w wyniku');
    expect(left.x1 - right.x0).toBe(31);
    expect(result?.tracks.map(({ itemId }) => itemId)).toEqual(['gemini-18-tor-gorny', 'gemini-18-tor-dolny']);
  });
});

describe('Sevroll Gemini 18, profil Focus II C', () => {
  // Instrukcja Sevroll „Linia Factor, Focus II”, s. 2, kolumna Focus II C.
  // https://sevroll.com/wp-content/uploads/2026/05/Instrukcja-montazu-Gemini-18_Linia-Factor-Focus-II.pdf#page=2
  it.each([
    [1564, 2, 795, 788, 739],
    [2364, 3, 806, 799, 750],
    [2364, 4, 612, 605, 556],
    [2364, 5, 495, 488, 440],
  ])('wylicza skrzydła, płytę i kątownik MINI dla światła %d mm i %d skrzydeł', (s, n, leafW, w, length) => {
    const result = defaultCatalog.deriveSlidingSystem(FOCUS_II_ID, { s, h: 2164, n, softClose: false });
    expect(result).toMatchObject({
      n,
      leafW,
      leafH: 2122,
      leafT: 18,
      filling: { h: 2120, w },
      bottomRail: { itemId: 'gemini-focus-ii-katownik-mini', length },
    });
    const [left, right] = result?.leaves ?? [];
    if (!left || !right) throw new Error('Zabrakło skrzydeł w wyniku');
    expect(left.x1 - right.x0).toBe(29);
  });

  it('podaje cięcia torów i kątownika dla projektu o dokładności 0,1 mm', () => {
    const result = defaultCatalog.deriveSlidingSystem(FOCUS_II_ID, {
      s: 1564,
      h: 2164,
      n: 2,
      softClose: false,
      precision: 0.1,
    });
    expect(result?.bottomRail?.length).toBe(739.6);
    expect(result?.tracks).toEqual([
      { position: 'top', itemId: 'gemini-focus-ii-tor-gorny', length: 1564, stockLength: 1700, screws: [] },
      { position: 'bottom', itemId: 'gemini-focus-ii-tor-dolny', length: 1564, stockLength: 1700, screws: [] },
    ]);
  });

  it('zwraca brak wyniku, gdy projekt wymaga samodomykacza', () => {
    expect(
      defaultCatalog.deriveSlidingSystem(FOCUS_II_ID, { s: 1564, h: 2164, n: 2, softClose: true }),
    ).toBeUndefined();
  });
});

describe('Sevroll Gemini 18, profil Fiona', () => {
  // Instrukcja Sevroll, s. 1–2: MINI pod płytą z uchwytem Fiona, K2 Decor pod płytą z uchwytem Oaza.
  // https://www.demos-trade.eu/product-file/download/55390#page=2
  it.each([
    [SYSTEM_ID, 1564, 2, 'gemini-18-katownik-mini', 756],
    [SYSTEM_ID, 2364, 3, 'gemini-18-katownik-mini', 765],
    [OAZA_ID, 1564, 2, 'gemini-18-katownik-k2-decor', 748],
    [OAZA_ID, 2364, 3, 'gemini-18-katownik-k2-decor', 759],
  ] as const)('dobiera kątownik dolny dla %s w otworze %d mm', (id, s, n, itemId, length) => {
    expect(defaultCatalog.deriveSlidingSystem(id, { s, h: 2164, n, softClose: false })?.bottomRail).toEqual({
      itemId,
      length,
    });
    expect(defaultCatalog.item(itemId)).toMatchObject({
      verified: true,
      role: 'bottomRail',
      stockLengths: [1700, 2350, 3000],
    });
  });
  it.each([
    { s: 1564, h: 2164, n: 2, softClose: false, leafW: 789, leafH: 2122, filling: { h: 2120, w: 782 } },
    { s: 2364, h: 2164, n: 3, softClose: false, leafW: 798, leafH: 2122, filling: { h: 2120, w: 791 } },
    { s: 1564, h: 2164, n: 2, softClose: true, leafW: 789, leafH: 2120, filling: { h: 2118, w: 782 } },
  ])('wylicza skrzydło i płytę przy świetle $s × $h, liczbie skrzydeł $n, domyku $softClose', (sample) => {
    const { leafW, leafH, filling, ...input } = sample;
    expect(derive(input)).toMatchObject({ leafW, leafH, filling });
  });

  it('assumption: rozmieszcza skrzydła R1b od tylnego toru na przemian, z symetrycznymi luzami', () => {
    const result = derive({ s: 2364, h: 2164, n: 3, softClose: false });
    expect(result?.leaves).toEqual([
      { x0: 2, x1: 800, channel: 0 },
      { x0: 783, x1: 1581, channel: 1 },
      { x0: 1564, x1: 2362, channel: 0 },
    ]);
    expect(result?.overlapCentres).toEqual([791.5, 1572.5]);
  });

  it('stosuje dokładność profilu hurtowni do rozmiarów, zachowując położenie zakładki', () => {
    const input = { s: 1564.8, h: 2164.75, n: 2, softClose: false, precision: 0.1 } as const;
    const result = derive(input);
    expect(result).toMatchObject({ leafW: 789.4, leafH: 2122.7, filling: { h: 2120.7, w: 782.4 } });
    expect(result?.overlapCentres[0]).toBeCloseTo(782.4, 8);
  });

  it.each([
    { s: 0, h: 2164, n: 2 },
    { s: 1564, h: 43, n: 2 },
    { s: 1564, h: Number.NaN, n: 2 },
    { s: 1564, h: 2164, n: 1 },
    { s: 1564, h: 2164, n: 2.5 },
    { s: 40, h: 2164, n: 3 },
  ])('zwraca brak wyniku dla niewykonalnego układu $s × $h, liczba skrzydeł $n', (input) => {
    expect(derive({ ...input, softClose: false })).toBeUndefined();
  });

  it.each([
    [1700, 2, 1700],
    [2000, 2, 2350],
    [2000.1, 3, 2350],
    [2350.1, 3, 3000],
    [6001, 7, undefined],
  ])(
    'dobiera liczbę skrzydeł i odcinki handlowe torów przy S = %d mm (instrukcja Sevroll, s. 1)',
    (s, n, stockLength) => {
      const result = derive({ s, h: 2164, n: 'auto', softClose: false });
      expect(result?.n).toBe(n);
      expect(result?.tracks.map((track) => track.stockLength)).toEqual([stockLength, stockLength]);
    },
  );

  it.each([
    [1564, 9, 5],
    [2364, 13, 7],
    [100, 1, 1],
    [99, 0, 0],
  ])('assumption: rozstaw wkrętów torów za Kallisto, s. 11, dla S = %d mm', (s, topCount, bottomCount) => {
    // https://hurtownia.komandor.pl/podkarpackie/wp-content/uploads/2018/05/Kallisto-instrukcja.pdf#page=11
    const result = derive({ s, h: 2164, n: 2, softClose: false });
    expect(result?.tracks.map(({ screws }) => screws.length)).toEqual([topCount, bottomCount]);
    for (const track of result?.tracks ?? []) {
      if (track.screws.length === 0) continue;
      expect(track.screws[0]).toBe(50);
      expect(track.screws.at(-1)).toBeCloseTo(s - 50, 8);
      const pitch = track.position === 'top' ? 200 : 400;
      track.screws.slice(1).forEach((x, index) => {
        expect(x - (track.screws[index] ?? 0)).toBeLessThanOrEqual(pitch + 1e-6);
      });
    }
  });

  it('utrzymuje pokrycie otworu po zaokrągleniu skrzydeł na siatce profilu', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5000, max: 120000 }),
        fc.integer({ min: 2, max: 12 }),
        fc.constantFrom(1, 0.5, 0.1),
        (widthInTenths, n, precision) => {
          const s = widthInTenths / 10;
          const result = derive({ s, h: 2164, n, softClose: false, precision });
          if (!result) throw new Error('Brak geometrii dla poprawnego światła');
          const covered = result.leafW * n - 17 * (n - 1);
          expect(covered).toBeGreaterThanOrEqual(s - 3 - n * precision - 1e-6);
          expect(covered).toBeLessThanOrEqual(s - 3 + 1e-6);
          expect(result.overlapCentres).toHaveLength(n - 1);
        },
      ),
    );
  });

  it('wiąże wzór z danymi katalogu i zachowuje odczyt danych bez rejestru wzorów', () => {
    const input = { s: 1564, h: 2164, n: 2, softClose: false };
    expect(defaultCatalog.deriveSlidingSystem(SYSTEM_ID, input)).toMatchObject({ leafW: 789 });
    expect(defaultCatalog.deriveSlidingSystem('nieznany', input)).toBeUndefined();

    const dataOnlyCatalog = createCatalog(defaultCatalog.data);
    expect(dataOnlyCatalog.slidingSystem(SYSTEM_ID)).toBeDefined();
    expect(dataOnlyCatalog.deriveSlidingSystem(SYSTEM_ID, input)).toBeUndefined();
  });
});
