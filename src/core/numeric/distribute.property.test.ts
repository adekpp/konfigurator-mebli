import fc from 'fast-check';
import { describe, it } from 'vitest';
import { largestRemainder } from './distribute';
import { isMultipleOf } from './round';
import { approxEq } from './tolerance';

const total = fc.double({ min: 0, max: 6000, noNaN: true, noDefaultInfinity: true });
const weights = fc
  .array(fc.integer({ min: 0, max: 10 }), { minLength: 1, maxLength: 8 })
  .filter((ws) => ws.some((w) => w > 0));
const step = fc.constantFrom(1, 0.5, 0.1);

describe('largestRemainder — własności', () => {
  it('suma części równa się całości', () => {
    fc.assert(
      fc.property(total, weights, step, (t, ws, s) => {
        const parts = largestRemainder(t, ws, s);
        return (
          parts.length === ws.length &&
          approxEq(
            parts.reduce((a, b) => a + b, 0),
            t,
          )
        );
      }),
    );
  });

  it('części są nieujemne i co najwyżej jedna nie jest wielokrotnością kroku', () => {
    fc.assert(
      fc.property(total, weights, step, (t, ws, s) => {
        const parts = largestRemainder(t, ws, s);
        return parts.every((p) => p >= 0) && parts.filter((p) => !isMultipleOf(p, s)).length <= 1;
      }),
    );
  });

  it('każda część różni się od ideału o mniej niż krok', () => {
    fc.assert(
      fc.property(total, weights, step, (t, ws, s) => {
        const sum = ws.reduce((a, b) => a + b, 0);
        const parts = largestRemainder(t, ws, s);
        return parts.every((p, i) => Math.abs(p - (t * (ws[i] ?? 0)) / sum) < s + 1e-6);
      }),
    );
  });

  it('jest deterministyczne', () => {
    fc.assert(
      fc.property(total, weights, step, (t, ws, s) => {
        const a = largestRemainder(t, ws, s);
        const b = largestRemainder(t, [...ws], s);
        return a.every((x, i) => x === b[i]);
      }),
    );
  });
});
