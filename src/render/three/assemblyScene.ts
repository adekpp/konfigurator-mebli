import type { AssemblyStep } from '@/core/assembly/types';
import type { BuildResult } from '@/core/engine/types';
import { IDENTITY_AXES } from '@/core/geometry/axis6';
import type { Vec3 } from '@/core/geometry/vec';
import { buildSceneModel, type SceneBox, type SceneCatalog } from '@/render/scene/buildSceneModel';

const metal = ['metal', 'metal', 'metal', 'metal', 'metal', 'metal'] as const;

function profile(key: string, centre: Vec3, size: Vec3): SceneBox {
  return { id: key, partKey: key, centre, size, axes: IDENTITY_AXES, surfaces: metal };
}

/** Profile mają poglądowy przekrój, a ich długość, tor i położenie pochodzą z silnika. */
export function assemblyBoxes(design: BuildResult, catalog: SceneCatalog): SceneBox[] {
  const model = buildSceneModel(design, catalog);
  const boxes = [...model.panels, ...model.profiles.filter((box) => box.id.endsWith('/runner'))];
  const handles = new Map(model.profiles.map((box) => [box.id, box]));
  for (const front of design.sliding) {
    const { opening, partPrefix, trackZone } = front;
    for (const [index, leaf] of front.leaves.entries()) {
      const prefix = `${partPrefix}/SK${index + 1}`;
      for (const side of ['L', 'R']) {
        const handle = handles.get(`${front.frontId}/${index + 1}/profile:${side}`);
        if (handle) boxes.push({ ...handle, partKey: `${prefix}-PRF:${side}` });
      }
      if (front.bottomRail) {
        const y = front.leafY0 + (front.leafH - front.filling.h) / 4;
        boxes.push(
          profile(
            `${prefix}-KD`,
            { x: (leaf.x0 + leaf.x1) / 2, y, z: leaf.zCentre },
            { x: front.bottomRail.length, y: Math.max(4, 2 * (y - front.leafY0)), z: front.leafT + 2 },
          ),
        );
      }
    }
    for (const track of front.tracks) {
      const top = track.position === 'top';
      const h = top ? 16 : 6;
      boxes.push(
        profile(
          `${partPrefix}/${top ? 'TG' : 'TD'}`,
          {
            x: opening.x0 + track.length / 2,
            y: top ? opening.y1 - h / 2 : opening.y0 + h / 2,
            z: opening.zFront - trackZone / 2,
          },
          { x: track.length, y: h, z: trackZone },
        ),
      );
    }
  }
  for (const interior of design.interiors) {
    for (const rail of interior.rails)
      boxes.push(
        profile(
          rail.key,
          {
            x: (rail.from.x + rail.to.x) / 2,
            y: rail.from.y,
            z: rail.from.z,
          },
          { x: rail.to.x - rail.from.x, y: rail.height, z: rail.width },
        ),
      );
  }
  return boxes;
}

/** Przygotowane skrzydło wraca do korpusu dopiero na odpowiednim torze w P9. */
export function visibleParts(step: AssemblyStep, fitted: Set<string>) {
  const fresh = new Set(step.parts.filter((part) => part.state === 'new').map((part) => part.key));
  if (step.action === 'hang') {
    for (const { key } of step.parts) if (/\/SK\d+-/.test(key)) fresh.add(key);
  }
  if (step.titleKey === 'assembly.drawerInsert') {
    for (const { key } of step.parts) fresh.add(key);
  }
  const loose = ['P0', 'P1', 'P2', 'P3'].includes(step.phase);
  const visible = new Set(loose ? [] : fitted);
  for (const { key } of step.parts) visible.add(key);
  if (!loose) for (const key of fresh) fitted.add(key);
  return { fresh, visible };
}
