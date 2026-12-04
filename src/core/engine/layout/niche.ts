import type { Box3 } from '@/core/geometry/vec';
import type { Dims, Niche } from '@/core/model/schema';
import type { Opening } from '../types';

export interface NicheLayout {
  unitId: string;
  dims: Dims;
  carcassX: number;
  opening: Opening;
  topTrack: 'ceiling' | 'header';
  leftWall: number;
  rightWall: number;
  topMin: number;
  topMax: number;
  allowance: number;
  survey: { x: number; y: number }[];
  obstacles: { id: number; name: string; bounds: Box3 }[];
}

/** Wartości początkowe formularza, do zastąpienia pomiarami miejsca realizacji. */
export function initialNiche(dims: Dims): Niche {
  const width = dims.w + 100,
    height = dims.h + 90;
  return {
    w: [width, width, width],
    h: [height, height, height],
    d: dims.d,
    clearance: { side: 50, top: 90 },
    scribeAllowance: 50,
    topTrack: 'header',
  };
}

/**
 * Rzędne obu ścian odnosimy do tej samej bazy przy posadzce. Każda szerokość ogranicza prawą
 * krawędź przy położeniu lewej ściany na danej wysokości. Niezależny pomiar pionu prawej
 * ściany też ogranicza prostokąt. Przy rozbieżności przyjmujemy mniej miejsca.
 */
export function solveNiche(unitId: string, n: Niche, frontClearance: number): NicheLayout {
  const leftTravel = n.plumb?.l ?? 0;
  const rightTravel = n.plumb?.r;
  const left = [0, -leftTravel / 2, -leftTravel];
  const right = [n.w[2], n.w[1] - leftTravel / 2, n.w[0] - leftTravel];
  if (rightTravel !== undefined) right.push(n.w[2] + rightTravel / 2, n.w[2] + rightTravel);
  const side = n.clearance?.side ?? 40;
  const top = n.clearance?.top ?? 90;
  const x0 = Math.ceil(Math.max(...left) + side);
  const x1 = Math.floor(Math.min(...right) - side);
  const topMin = Math.min(...n.h);
  const dims = { w: x1 - x0, h: Math.floor(topMin - top), d: Math.floor(n.d - frontClearance) };
  const topTrack = n.topTrack ?? 'header';
  return {
    unitId,
    dims,
    carcassX: x0,
    opening: { x0, x1, y0: 0, y1: topTrack === 'header' ? dims.h : topMin, zRear: 0, zFront: n.d },
    topTrack,
    topMin,
    topMax: Math.max(...n.h),
    leftWall: Math.min(...left),
    rightWall: Math.max(...right),
    allowance: n.scribeAllowance ?? 15,
    survey: [
      { x: 0, y: 0 },
      { x: -leftTravel / 2, y: n.h[0] / 2 },
      { x: -leftTravel, y: n.h[0] },
      { x: n.w[0] / 2 - leftTravel, y: n.h[1] },
      { x: n.w[0] - leftTravel, y: n.h[2] },
      { x: n.w[1] - leftTravel / 2, y: n.h[2] / 2 },
      { x: n.w[2], y: 0 },
    ],
    obstacles: (n.obstacles ?? []).map(({ id, name, x, y, z, w, h, d }) => ({
      id,
      name,
      bounds: { min: { x, y, z }, max: { x: x + w, y: y + h, z: z + d } },
    })),
  };
}
