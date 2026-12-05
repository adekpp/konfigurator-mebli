import type { HardwareItem } from '@/core/catalog/types';
import type { Vec3 } from '@/core/geometry/vec';

/** Wspólny obrys RAY dla mebla i podglądu okucia. Podstawa uchwytu leży w z = 0. */
export function rayPull({ spacing, length, width, projection, id }: Extract<HardwareItem, { kind: 'frontPull' }>) {
  const bodyColor = id === 'gtv-ray-128-graphite' ? '#6d6c6d' : '#242422';
  const ridgeColor = id === 'gtv-ray-128-graphite' ? '#808082' : '#3a3937';
  const gripDepth = width * 0.52;
  const gripZ = projection - gripDepth / 2;
  const block = (centre: Vec3, size: Vec3, color = bodyColor) => ({ centre, size, color });
  return [
    block({ x: 0, y: 0, z: gripZ }, { x: width, y: length, z: gripDepth - 0.5 }),
    ...[-1, 1].map((side) =>
      block({ x: 0, y: (side * spacing) / 2, z: gripZ / 2 }, { x: width * 0.74, y: width * 1.18, z: gripZ }),
    ),
    ...[-3, -1, 1, 3].map((ridge) =>
      block(
        { x: (ridge * width) / 9, y: 0, z: projection - 0.4 },
        { x: width / 11, y: length - 2, z: 0.8 },
        ridgeColor,
      ),
    ),
  ];
}
