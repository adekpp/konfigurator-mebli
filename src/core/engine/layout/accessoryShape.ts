import type { Vec3 } from '@/core/geometry/vec';
import type { InteriorAccessory } from '../types';

interface Bar {
  centre: Vec3;
  size: Vec3;
  tiltX: number;
}
/** Poglądowe przekroje drutów i profili. Gabaryt, podział zestawu i ruch wynikają z modelu producenta. */
export function accessoryShape(a: InteriorAccessory, open = false): Bar[] {
  const { min, max } = a.bounds,
    s = a.spec;
  const midX = (min.x + max.x) / 2,
    midZ = (min.z + max.z) / 2,
    w = max.x - min.x;
  const parts: Bar[] = [];
  const bar = (x: number, y: number, z: number, width: number, height: number, depth: number, tiltX = 0) => {
    parts.push({ centre: { x, y, z }, size: { x: width, y: height, z: depth }, tiltX });
  };
  if (s.type === 'lift') {
    const base = max.y - s.raisedHeight;
    const dz = s.housingDepth / 2 + s.reachFromHousing;
    const dy = s.raisedHeight - s.loweredHeight;
    const radius = (dz ** 2 + dy ** 2) / (2 * dy);
    const pivot = max.y - radius;
    const y = open ? base + s.loweredHeight : max.y;
    const z = open ? midZ + dz : midZ;
    const tilt = open ? Math.atan2(dz, y - pivot) : 0;
    for (const sign of [-1, 1]) {
      bar(
        midX + (sign * (w - s.housingWidth)) / 2,
        base + s.housingHeight / 2,
        midZ,
        s.housingWidth,
        s.housingHeight,
        s.housingDepth,
      );
      bar(midX + (sign * (w - s.housingWidth)) / 2, (y + pivot) / 2, (z + midZ) / 2, 16, radius, 24, tilt);
    }
    bar(midX, y - 12, z, w - s.housingWidth, 24, 25);
    bar(midX, y - s.handleLength / 2, z, 12, s.handleLength, 12);
    bar(midX, y - s.handleLength + 8, z, 64, 16, 24);
  } else {
    const dz = open ? a.movement.max.z - max.z : 0;
    const z0 = min.z + dz,
      z1 = max.z + dz,
      y = max.y - 25,
      d = z1 - z0;
    for (const side of [-1, 1]) {
      bar(midX + (side * (w - 14)) / 2, y, midZ, 14, 48, 450);
      bar(midX + (side * (w - 44)) / 2, y, midZ + dz, 18, 40, d);
    }
    for (const z of [z0 + 10, z1 - 10]) bar(midX, y, z, w - 28, 50, 20);
    if (s.type === 'trouserRack') {
      const n = s.rodCount ?? 0;
      for (let i = 1; i <= n; i++) bar(min.x + 24 + ((w - 48) * i) / (n + 1), y, z0 + d / 2, 10, 10, d - 20);
    } else {
      for (const depth of [0.12, 0.56]) {
        const rear = z0 + depth * d,
          front = rear + 0.29 * d;
        for (const x of [min.x + 42, max.x - 42]) {
          const dy = y - min.y - 8;
          bar(
            x,
            min.y + 8 + dy / 2,
            (rear + front) / 2,
            9,
            Math.hypot(dy, front - rear),
            9,
            -Math.atan2(front - rear, dy),
          );
        }
        for (const [z, h] of [
          [rear, y],
          [front, min.y + 8],
          [front - 25, min.y + 26],
        ] as const)
          bar(midX, h, z, w - 80, 8, 8);
      }
    }
  }
  return parts;
}

/** Prostokąt rzutu czołowego, również dla pochylonych prętów. */
export function accessoryFrontRect({ centre: c, size: s, tiltX }: Bar) {
  const h = Math.abs(Math.cos(tiltX)) * s.y + Math.abs(Math.sin(tiltX)) * s.z;
  return { min: { x: c.x - s.x / 2, y: c.y - h / 2 }, max: { x: c.x + s.x / 2, y: c.y + h / 2 } };
}
