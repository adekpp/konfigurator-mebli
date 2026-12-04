import { describe, expect, it } from 'vitest';
import { A4_PT, mmToPt } from './units';

describe('mmToPt: mm·72/25,4', () => {
  it.each([
    [25.4, 72],
    [10, 28.346456692913385],
    [50, 141.73228346456693],
    [100, 283.46456692913387],
    [210, 595.2755905511812],
    [297, 841.8897637795276],
  ])('%d mm → %d pt', (mm, pt) => {
    expect(mmToPt(mm)).toBeCloseTo(pt, 9);
  });

  it('kwadrat kalibracyjny 50 mm ma 141,73 pt', () => {
    expect(mmToPt(50)).toBeCloseTo(141.73, 2);
  });

  it('A4 z pdfmake (595,28 × 841,89 pt) odpowiada 210 × 297 mm z dokładnością 0,01 pt', () => {
    expect(Math.abs(A4_PT.width - mmToPt(210))).toBeLessThan(0.01);
    expect(Math.abs(A4_PT.height - mmToPt(297))).toBeLessThan(0.01);
  });
});
