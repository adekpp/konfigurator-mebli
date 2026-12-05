import { IDENTITY_AXES } from '@/core/geometry/axis6';
import type { Box3 } from '@/core/geometry/vec';
import type { SceneBox, Surface } from './buildSceneModel';

/** Prostokątny obrys rzeczywistej tafli lub profilu w jego pozycji montażowej. */
export function frameBox(key: string, leafId: string, { min, max }: Box3, surface: Surface, rear = false): SceneBox {
  return {
    id: key,
    partKey: key,
    leafId,
    axes: IDENTITY_AXES,
    centre: { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 },
    size: { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z },
    surfaces:
      surface === 'mirror'
        ? ['glass', 'glass', 'glass', 'glass', rear ? 'mirrorBack' : 'mirror', rear ? 'mirror' : 'mirrorBack']
        : [surface, surface, surface, surface, surface, surface],
  };
}
