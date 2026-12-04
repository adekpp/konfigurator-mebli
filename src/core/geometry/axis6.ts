/**
 * Orientacja formatki jako permutacja osi ze znakiem (ADR 0003): bez obrotów zmiennoprzecinkowych.
 *
 * Lokalne osie formatki: `u` — wzdłuż długości L (słoje), `v` — wzdłuż szerokości W, `n` — przez grubość,
 * w stronę lica A. Dozwolone są tylko orientacje prawoskrętne (24 obroty) — ramy formatek nigdy nie są lustrzane,
 * więc lico A i krawędź D1 zawsze znaczą to samo na karcie wierceń i w 3D.
 */
import { type Axis, cross, dot, type Vec3 } from './vec';

export type SignedAxis = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

export const SIGNED_AXES: readonly SignedAxis[] = ['+x', '-x', '+y', '-y', '+z', '-z'];

export interface Axis6 {
  /** Kierunek w świecie lokalnej osi x formatki (wzdłuż L, od S1 do S2). */
  readonly u: SignedAxis;
  /** Kierunek w świecie lokalnej osi y formatki (wzdłuż W, od D1 do D2). */
  readonly v: SignedAxis;
  /** Kierunek w świecie lokalnej osi z formatki (przez grubość, od lica B do lica A). */
  readonly n: SignedAxis;
}

export const IDENTITY_AXES: Axis6 = { u: '+x', v: '+y', n: '+z' };

export function axisOf(s: SignedAxis): Axis {
  return s[1] as Axis;
}

export function signOf(s: SignedAxis): 1 | -1 {
  return s[0] === '+' ? 1 : -1;
}

export function dirOf(s: SignedAxis): Vec3 {
  const k = signOf(s);
  switch (axisOf(s)) {
    case 'x':
      return { x: k, y: 0, z: 0 };
    case 'y':
      return { x: 0, y: k, z: 0 };
    case 'z':
      return { x: 0, y: 0, z: k };
  }
}

/** Kierunek przeciwny. */
export function negate(s: SignedAxis): SignedAxis {
  return `${s[0] === '+' ? '-' : '+'}${axisOf(s)}` as SignedAxis;
}

/** +1 — prawoskrętna, −1 — lustrzana, 0 — osie się powtarzają (nie jest permutacją). */
export function handedness(a: Axis6): 1 | -1 | 0 {
  const det = dot(dirOf(a.u), cross(dirOf(a.v), dirOf(a.n)));
  return det > 0 ? 1 : det < 0 ? -1 : 0;
}

/**
 * Tworzy orientację po sprawdzeniu, że jest obrotem (permutacja osi, prawoskrętna).
 * Przy orientacji lustrzanej trzeba odwrócić jedną oś (zwykle `u`, czyli zamienić S1 z S2).
 */
export function axis6(u: SignedAxis, v: SignedAxis, n: SignedAxis): Axis6 {
  const a: Axis6 = { u, v, n };
  const h = handedness(a);
  if (h === 0) throw new Error(`Axis6: osie ${u}, ${v}, ${n} nie tworzą permutacji`);
  if (h < 0) {
    throw new Error(`Axis6: orientacja ${u}, ${v}, ${n} jest lustrzana — odwróć jedną oś (np. u → ${negate(u)})`);
  }
  return a;
}

/** Wszystkie 24 orientacje prawoskrętne (do testów własności). */
export const ALL_AXIS6: readonly Axis6[] = (() => {
  const out: Axis6[] = [];
  for (const u of SIGNED_AXES) {
    for (const v of SIGNED_AXES) {
      for (const n of SIGNED_AXES) {
        const a: Axis6 = { u, v, n };
        if (handedness(a) === 1) out.push(a);
      }
    }
  }
  return out;
})();
