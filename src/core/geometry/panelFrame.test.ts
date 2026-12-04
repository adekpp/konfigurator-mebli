import { describe, expect, it } from 'vitest';
import { ALL_AXIS6, axis6, handedness } from './axis6';
import {
  faceNormalWorld,
  faceTowards,
  panelWorldBox,
  placementFromBoxMin,
  referenceCorner,
  toLocal,
  toWorld,
} from './panelFrame';
import { boxesInterpenetrate, boxFromCorners, boxOverlapDepth } from './vec';

describe('Axis6', () => {
  it('ma dokładnie 24 orientacje prawoskrętne', () => {
    expect(ALL_AXIS6).toHaveLength(24);
    expect(ALL_AXIS6.every((a) => handedness(a) === 1)).toBe(true);
  });

  it('odrzuca orientacje lustrzane z podpowiedzią', () => {
    // bok lewy z S1 na dole: słoje w górę, D1 z przodu, lico A do wnętrza — lustrzane
    expect(() => axis6('+y', '-z', '+x')).toThrow(/lustrzana.*u → -y/);
  });

  it('odrzuca osie powtórzone', () => {
    expect(() => axis6('+x', '-x', '+z')).toThrow(/permutacji/);
  });
});

describe('rama formatki — bok szafy 2300 × 650 × 18', () => {
  const size = { l: 2300, w: 650, t: 18 };
  // Bok lewy (BL): słoje pionowo, D1 = przód (+Z), lico A = wnętrze (+X); S1 wypada u góry.
  const leftAxes = axis6('-y', '-z', '+x');
  const left = placementFromBoxMin(leftAxes, size, { x: 0, y: 0, z: 0 });

  it('zajmuje oczekiwany prostopadłościan', () => {
    expect(panelWorldBox(left, size)).toEqual(boxFromCorners({ x: 0, y: 0, z: 0 }, { x: 18, y: 2300, z: 650 }));
  });

  it('narożnik 0 (S1 ∩ D1 na licu A) leży u góry, z przodu, od wnętrza', () => {
    expect(toWorld(left, referenceCorner(size))).toEqual({ x: 18, y: 2300, z: 650 });
  });

  it('krawędź D1 jest z przodu, lico A od wnętrza, S1 u góry', () => {
    expect(faceTowards(leftAxes, '+z')).toBe('D1');
    expect(faceTowards(leftAxes, '+x')).toBe('A');
    expect(faceTowards(leftAxes, '+y')).toBe('S1');
    expect(faceNormalWorld(leftAxes, 'B')).toEqual({ x: -1, y: 0, z: 0 });
  });

  it('otwór 37 mm od przodu i 100 mm od góry na licu A ma właściwe położenie w świecie', () => {
    const hole = { x: 100, y: 37, z: 18 };
    const world = toWorld(left, hole);
    expect(world).toEqual({ x: 18, y: 2200, z: 613 });
    expect(toLocal(left, world)).toEqual(hole);
  });

  it('bok prawy (BP) ma S1 na dole — ramy nie są lustrzane', () => {
    const rightAxes = axis6('+y', '-z', '-x');
    expect(faceTowards(rightAxes, '+z')).toBe('D1');
    expect(faceTowards(rightAxes, '-x')).toBe('A');
    expect(faceTowards(rightAxes, '-y')).toBe('S1');
  });
});

describe('prostopadłościany', () => {
  const a = boxFromCorners({ x: 0, y: 0, z: 0 }, { x: 18, y: 2300, z: 650 });

  it('styk nie jest przenikaniem', () => {
    const touching = boxFromCorners({ x: 18, y: 100, z: 0 }, { x: 800, y: 118, z: 650 });
    expect(boxOverlapDepth(a, touching).x).toBe(0);
    expect(boxesInterpenetrate(a, touching)).toBe(false);
  });

  it('nakładanie powyżej tolerancji jest przenikaniem', () => {
    const overlapping = boxFromCorners({ x: 17, y: 100, z: 0 }, { x: 800, y: 118, z: 650 });
    expect(boxesInterpenetrate(a, overlapping)).toBe(true);
  });
});
