import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { planLinearStock } from './linearStock';

describe('rozkład odcinków na długościach handlowych', () => {
  it('wykorzystuje gotowy odcinek bez cięcia, skrócenie o mniej niż rzaz wymaga jednego przejścia piły', () => {
    expect(planLinearStock([{ length: 1700 }], [1700], 4.4).bars[0]).toMatchObject({ remainder: 0, sawCuts: 0 });
    expect(planLinearStock([{ length: 1699 }], [1700], 4.4).bars[0]).toMatchObject({ remainder: 0, sawCuts: 1 });
    const pair = [{ length: 100 }, { length: 100 }];
    const [bar] = planLinearStock(pair, [204.4], 4.4).bars;
    expect(bar).toMatchObject({ sawCuts: 1, remainder: 0, cuts: [{ start: 0 }, { start: 104.4 }] });
    expect(planLinearStock(pair, [204.3], 4.4).bars).toHaveLength(2);
  });

  it('zgłasza każdy brak długości handlowej i nie modyfikuje wejścia', () => {
    const cuts = [{ length: 6501 }, { length: 100 }];
    expect(planLinearStock(cuts, [], 4.4)).toEqual({ bars: [], unplaced: cuts });
    expect(planLinearStock(cuts, [6500], 0).unplaced).toEqual([cuts[0]]);
    expect(cuts).toEqual([{ length: 6501 }, { length: 100 }]);
  });

  it('zachowuje sztuki, pozycje, rzaz i końcowy odpad w każdym odcinku handlowym', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 400 }), { maxLength: 40 }),
        fc.array(fc.integer({ min: 1, max: 450 }), { maxLength: 8 }),
        fc.integer({ min: 0, max: 80 }),
        (pieces, stocks, kerfTenths) => {
          const cuts = pieces.map((length, id) => ({ length, id }));
          const kerf = kerfTenths / 10;
          const { bars, unplaced } = planLinearStock(cuts, stocks, kerf);
          const ids = unplaced.map(({ id }) => id);
          for (const cut of unplaced) expect(stocks.every((length) => length < cut.length)).toBe(true);
          for (const bar of bars) {
            expect(stocks).toContain(bar.length);
            let start = 0;
            let sawCuts = 0;
            for (const segment of bar.cuts) {
              ids.push(segment.part.id);
              expect(segment.start).toBeCloseTo(start, 8);
              const end = start + segment.part.length;
              expect(end).toBeLessThanOrEqual(bar.length + 1e-8);
              if (end < bar.length - 1e-8) sawCuts++;
              start = Math.min(bar.length, end + kerf);
            }
            expect(bar.remainder).toBeCloseTo(bar.length - start, 8);
            expect(bar.sawCuts).toBe(sawCuts);
          }
          expect(ids.sort((a, b) => a - b)).toEqual(cuts.map(({ id }) => id));
        },
      ),
    );
  });
});
