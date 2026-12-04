/**
 * Wektory i prostopadłościany w układzie świata (ADR 0003): milimetry, Y w górę, +X w prawo, +Z do przodu.
 */
import { OVERLAP_TOL } from '@/core/numeric/tolerance';

export type Axis = 'x' | 'y' | 'z';

export const AXES: readonly Axis[] = ['x', 'y', 'z'];

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Prostopadłościan wyrównany do osi świata (`min` ≤ `max` na każdej osi). */
export interface Box3 {
  readonly min: Vec3;
  readonly max: Vec3;
}

export const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a: Vec3, k: number): Vec3 {
  return { x: a.x * k, y: a.y * k, z: a.z * k };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function component(v: Vec3, axis: Axis): number {
  return v[axis];
}

/** Prostopadłościan rozpięty na dwóch przeciwległych narożnikach (w dowolnej kolejności). */
export function boxFromCorners(a: Vec3, b: Vec3): Box3 {
  return {
    min: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) },
    max: { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y), z: Math.max(a.z, b.z) },
  };
}

export function boxSize(b: Box3): Vec3 {
  return sub(b.max, b.min);
}

/**
 * Głębokość nałożenia dwóch prostopadłościanów na każdej osi: wartość dodatnia = nakładanie,
 * zero = styk, ujemna = szczelina.
 */
export function boxOverlapDepth(a: Box3, b: Box3): Vec3 {
  return {
    x: Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x),
    y: Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y),
    z: Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z),
  };
}

/** Czy bryły się przenikają (nakładanie większe niż `tol` na wszystkich trzech osiach). */
export function boxesInterpenetrate(a: Box3, b: Box3, tol: number = OVERLAP_TOL): boolean {
  const d = boxOverlapDepth(a, b);
  return d.x > tol && d.y > tol && d.z > tol;
}
