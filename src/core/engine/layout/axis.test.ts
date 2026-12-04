import { describe, expect, it } from 'vitest';
import { solveSplitAxis } from './axis';

describe('solveSplitAxis', () => {
  it('wyznacza światło kolumn R1a z osi zakładki', () => {
    expect(
      solveSplitAxis({
        start: 18,
        end: 1582,
        sizes: [{ flex: 1 }, { flex: 1 }],
        dividers: [{ thickness: 18, center: 800 }],
        precision: 1,
      }),
    ).toEqual({
      ok: true,
      children: [
        { start: 18, end: 791 },
        { start: 809, end: 1582 },
      ],
      dividers: [{ start: 791, end: 809 }],
    });
  });

  it('wyznacza światło kolumn R1b bez zaokrąglania położeń przegród', () => {
    expect(
      solveSplitAxis({
        start: 18,
        end: 2382,
        sizes: [{ flex: 1 }, { flex: 1 }, { flex: 1 }],
        dividers: [
          { thickness: 18, center: 809.5 },
          { thickness: 18, center: 1590.5 },
        ],
        precision: 1,
      }),
    ).toEqual({
      ok: true,
      children: [
        { start: 18, end: 800.5 },
        { start: 818.5, end: 1581.5 },
        { start: 1599.5, end: 2382 },
      ],
      dividers: [
        { start: 800.5, end: 818.5 },
        { start: 1581.5, end: 1599.5 },
      ],
    });
  });

  it('dzieli odcinki niezależnie, zachowuje mm i grubości oraz rozdaje reszty w obrębie odcinka', () => {
    expect(
      solveSplitAxis({
        start: 0,
        end: 701,
        sizes: [{ mm: 100 }, { flex: 1 }, { flex: 1 }, { flex: 1 }],
        dividers: [{ thickness: 10.5 }, { thickness: 20, center: 310.5 }, { thickness: 0 }],
        precision: 1,
      }),
    ).toEqual({
      ok: true,
      children: [
        { start: 0, end: 100 },
        { start: 110.5, end: 300.5 },
        { start: 320.5, end: 511 },
        { start: 511, end: 701 },
      ],
      dividers: [
        { start: 100, end: 110.5 },
        { start: 300.5, end: 320.5 },
        { start: 511, end: 511 },
      ],
    });
  });

  it('dzieli wysokość pięciu komórek za pomocą największych reszt', () => {
    const result = solveSplitAxis({
      start: 118,
      end: 2282,
      sizes: Array.from({ length: 5 }, () => ({ flex: 1 })),
      dividers: Array.from({ length: 4 }, () => ({ thickness: 18 })),
      precision: 1,
    });
    expect(result.ok && result.children.map(({ start, end }) => end - start)).toEqual([419, 419, 418, 418, 418]);
  });

  it('zgłasza kotwice w odwróconej kolejności', () => {
    expect(
      solveSplitAxis({
        start: 0,
        end: 300,
        sizes: [{ flex: 1 }, { flex: 1 }, { flex: 1 }],
        dividers: [
          { thickness: 18, center: 200 },
          { thickness: 18, center: 100 },
        ],
        precision: 1,
      }),
    ).toEqual({ ok: false, reason: 'invalidAnchor', index: 1 });
  });

  it.each([
    [120, 'segmentOverconstrained'],
    [200, 'segmentUnderconstrained'],
  ])('zgłasza niepełny lub nadmiarowy podział stały dla wymiaru %s', (end, reason) => {
    expect(
      solveSplitAxis({
        start: 0,
        end,
        sizes: [{ mm: 100 }, { mm: 50 }],
        dividers: [{ thickness: 18 }],
        precision: 1,
      }),
    ).toEqual({ ok: false, reason, index: 0 });
  });

  it('zgłasza brak miejsca na komórkę elastyczną', () => {
    expect(
      solveSplitAxis({
        start: 0,
        end: 118,
        sizes: [{ mm: 100 }, { flex: 1 }],
        dividers: [{ thickness: 18 }],
        precision: 1,
      }),
    ).toEqual({ ok: false, reason: 'nonPositiveChild', index: 1 });
  });
});
