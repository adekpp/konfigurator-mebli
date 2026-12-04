import fc from 'fast-check';
import { describe, it } from 'vitest';
import { ALL_AXIS6, axisOf, dirOf } from './axis6';
import {
  faceNormalWorld,
  faceTowards,
  PANEL_FACES,
  panelWorldBox,
  placementFromBoxMin,
  toLocal,
  toWorld,
} from './panelFrame';
import { boxSize, dot } from './vec';

const axes = fc.constantFrom(...ALL_AXIS6);
const coord = fc.double({ min: -5000, max: 5000, noNaN: true, noDefaultInfinity: true });
const point = fc.record({ x: coord, y: coord, z: coord });
const size = fc.record({
  l: fc.integer({ min: 1, max: 2800 }),
  w: fc.integer({ min: 1, max: 2070 }),
  t: fc.constantFrom(3, 16, 18, 18.6, 25),
});
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-6;

describe('rama formatki — własności', () => {
  it('lokalne → świat → lokalne to tożsamość', () => {
    fc.assert(
      fc.property(axes, point, point, (a, origin, p) => {
        const back = toLocal({ origin, axes: a }, toWorld({ origin, axes: a }, p));
        return close(back.x, p.x) && close(back.y, p.y) && close(back.z, p.z);
      }),
    );
  });

  it('wymiary prostopadłościanu w świecie to permutacja L, W, T zgodna z osiami', () => {
    fc.assert(
      fc.property(axes, size, point, (a, s, origin) => {
        const box = boxSize(panelWorldBox({ origin, axes: a }, s));
        return close(box[axisOf(a.u)], s.l) && close(box[axisOf(a.v)], s.w) && close(box[axisOf(a.n)], s.t);
      }),
    );
  });

  it('placementFromBoxMin umieszcza minimum prostopadłościanu w zadanym punkcie', () => {
    fc.assert(
      fc.property(axes, size, point, (a, s, min) => {
        const box = panelWorldBox(placementFromBoxMin(a, s, min), s);
        return close(box.min.x, min.x) && close(box.min.y, min.y) && close(box.min.z, min.z);
      }),
    );
  });

  it('lico A jest zwrócone w kierunku osi n, a każda ściana ma inny kierunek', () => {
    fc.assert(
      fc.property(axes, (a) => {
        const aNormal = faceNormalWorld(a, 'A');
        const distinct = new Set(PANEL_FACES.map((f) => JSON.stringify(faceNormalWorld(a, f))));
        return dot(aNormal, dirOf(a.n)) === 1 && distinct.size === 6 && faceTowards(a, a.n) === 'A';
      }),
    );
  });
});
