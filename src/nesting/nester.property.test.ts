import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type NestingInput, type NestingPart, type NestingRect, nester } from './nester';

const mm = (min: number, max: number) => fc.integer({ min: min * 10, max: max * 10 }).map((n) => n / 10);
const parts = fc
  .array(fc.record({ width: mm(1, 200), height: mm(1, 200), grainLocked: fc.boolean() }), {
    maxLength: 40,
  })
  .map((items) => items.map((item, i) => ({ ...item, id: String(i), label: `Formatka ${i + 1}` })));
const inputs = fc.record({
  sheetWidth: mm(100, 400),
  sheetHeight: mm(50, 250),
  trim: mm(0, 25),
  kerf: mm(0, 5),
  parts,
});
const eps = 1e-8;

function separatedBy(a: NestingRect, b: NestingRect, gap: number) {
  return (
    a.x + a.width + gap <= b.x + eps ||
    b.x + b.width + gap <= a.x + eps ||
    a.y + a.height + gap <= b.y + eps ||
    b.y + b.height + gap <= a.y + eps
  );
}

describe('rozkład gilotynowy arkuszy', () => {
  it('umieszcza dokładnie raz każdą mieszczącą się sztukę, z zachowaniem rzazu, okrawania i słojów', () => {
    fc.assert(
      fc.property(inputs, (input) => {
        const { sheets, unplaced } = nester.nest(input);
        const ids = unplaced.map((part) => part.id);
        const byId = new Map(input.parts.map((part) => [part.id, part]));
        const usableWidth = input.sheetWidth - 2 * input.trim;
        const usableHeight = input.sheetHeight - 2 * input.trim;
        for (const part of unplaced) {
          expect(part.width > usableWidth + eps || part.height > usableHeight + eps).toBe(true);
          if (!part.grainLocked) expect(part.height > usableWidth + eps || part.width > usableHeight + eps).toBe(true);
        }
        for (const sheet of sheets) {
          expect(sheet.placements.length).toBeGreaterThan(0);
          for (const [i, placed] of sheet.placements.entries()) {
            ids.push(placed.id);
            const part = byId.get(placed.id);
            if (!part) throw Error('Brak formatki wejściowej');
            expect(placed.label).toBe(part.label);
            expect(placed.rotated && part.grainLocked).toBe(false);
            expect([placed.width, placed.height]).toEqual(
              placed.rotated ? [part.height, part.width] : [part.width, part.height],
            );
            for (const other of sheet.placements.slice(i + 1))
              expect(separatedBy(placed, other, input.kerf)).toBe(true);
          }
          for (const rect of [...sheet.placements, ...sheet.waste]) {
            expect(rect.x).toBeGreaterThanOrEqual(input.trim - eps);
            expect(rect.y).toBeGreaterThanOrEqual(input.trim - eps);
            expect(rect.x + rect.width).toBeLessThanOrEqual(input.sheetWidth - input.trim + eps);
            expect(rect.y + rect.height).toBeLessThanOrEqual(input.sheetHeight - input.trim + eps);
          }
          for (const waste of sheet.waste) {
            expect(Math.min(waste.width, waste.height)).toBeGreaterThan(0);
            for (const placed of sheet.placements) expect(separatedBy(waste, placed, input.kerf)).toBe(true);
          }
        }
        expect(ids.sort()).toEqual(input.parts.map((p) => p.id).sort());
      }),
    );
  });

  const part: NestingPart = { id: 'BOK-L', label: 'Lewy bok', width: 50, height: 100, grainLocked: false };
  const base: NestingInput = { sheetWidth: 105, sheetHeight: 55, trim: 2.5, kerf: 3.2, parts: [part] };

  it('obraca płytę bez słojów, dopasowuje ją dokładnie po okrawaniu i nie dodaje zbędnych cięć', () => {
    const [sheet] = nester.nest(base).sheets;
    expect(sheet).toEqual({
      cuts: [],
      waste: [],
      placements: [{ id: part.id, label: part.label, x: 2.5, y: 2.5, width: 100, height: 50, rotated: true }],
    });
    const locked = { ...part, grainLocked: true };
    expect(nester.nest({ ...base, parts: [locked] })).toEqual({ sheets: [], unplaced: [locked] });
  });

  it('tnie najpierw przez cały wolny prostokąt, następnie tylko przez oddzielony pas', () => {
    const [sheet] = nester.nest({
      ...base,
      sheetWidth: 115,
      sheetHeight: 155,
      parts: [{ ...part, grainLocked: true }],
    }).sheets;
    expect(sheet?.cuts).toEqual([
      { type: 'vertical', x: 52.5, y: 2.5, length: 150 },
      { type: 'horizontal', x: 2.5, y: 102.5, length: 50 },
    ]);
  });

  it('otwiera drugi arkusz, jeśli między dwiema sztukami zabraknie miejsca na rzaz', () => {
    const pair = [part, { ...part, id: 'BOK-P' }];
    const input = { ...base, parts: pair, sheetWidth: 100, sheetHeight: 103.2, trim: 0 };
    expect(nester.nest(input).sheets).toHaveLength(1);
    expect(nester.nest({ ...input, sheetHeight: 103.1 }).sheets).toHaveLength(2);
  });

  it('zwraca wadliwe dane jako nieumieszczone, nadal rozmieszcza poprawne sztuki', () => {
    const invalid = { ...part, id: 'P', height: -1 };
    expect(nester.nest({ ...base, parts: [part, invalid] }).unplaced).toEqual([invalid]);
    expect(nester.nest({ ...base, sheetWidth: 5 })).toEqual({ sheets: [], unplaced: [part] });
    expect(nester.nest({ ...base, parts: [] })).toEqual({ sheets: [], unplaced: [] });
  });
});
