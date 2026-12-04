import fc from 'fast-check';
import { describe, it } from 'vitest';
import { isMultipleOf, q, type RoundMode } from './round';

const value = fc.double({ min: -10_000, max: 10_000, noNaN: true, noDefaultInfinity: true });
const step = fc.constantFrom(1, 0.5, 0.1);
const mode = fc.constantFrom<RoundMode>('down', 'up', 'nearest');

describe('q — własności', () => {
  it('wynik jest wielokrotnością kroku', () => {
    fc.assert(fc.property(value, step, mode, (v, s, m) => isMultipleOf(q(v, s, m), s)));
  });

  it('jest idempotentne', () => {
    fc.assert(
      fc.property(value, step, mode, (v, s, m) => {
        const once = q(v, s, m);
        return q(once, s, m) === once;
      }),
    );
  });

  it('w dół nie przekracza wartości, w górę nie schodzi poniżej (z tolerancją szumu)', () => {
    fc.assert(fc.property(value, step, (v, s) => q(v, s, 'down') <= v + s * 1e-9 && q(v, s, 'up') >= v - s * 1e-9));
  });

  it('do najbliższej różni się o co najwyżej pół kroku', () => {
    fc.assert(fc.property(value, step, (v, s) => Math.abs(q(v, s, 'nearest') - v) <= s / 2 + 1e-9));
  });

  it('do najbliższej jest symetryczne względem zera', () => {
    fc.assert(fc.property(value, step, (v, s) => q(-v, s, 'nearest') === -q(v, s, 'nearest') || q(v, s) === 0));
  });
});
