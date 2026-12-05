import type { BuildResult, Panel, PartKey } from '@/core/engine/types';
import { dirOf } from '@/core/geometry/axis6';
import { faceTowards, toWorld } from '@/core/geometry/panelFrame';
import type { Vec3 } from '@/core/geometry/vec';
import type { SceneBox, SceneCatalog } from './buildSceneModel';

export interface SceneMountedHinge {
  readonly id: string;
  readonly itemId: string;
  readonly leafId: string;
  readonly inward: 1 | -1;
  readonly cup: Vec3;
  readonly cupDiameter: number;
  readonly cupScrews: readonly Vec3[];
  readonly plate: Vec3;
  readonly plateScrews: readonly Vec3[];
  readonly finish: 'satin' | 'bright';
}

export interface SceneMountedRunner {
  readonly box: SceneBox;
  readonly itemId: string;
  readonly drawerId: string;
  readonly inward: 1 | -1;
  readonly underneath: boolean;
}

export interface SceneMountedCam {
  readonly id: string;
  readonly centre: Vec3;
  readonly outward: Vec3;
  readonly diameter: number;
}

export function mountedCams(
  result: Partial<Pick<BuildResult, 'hardware'>>,
  catalog: SceneCatalog | undefined,
): SceneMountedCam[] {
  return (result.hardware ?? []).flatMap(({ itemId, position, assembly }, index) => {
    if (assembly.action !== 'join' || !assembly.access) return [];
    const item = catalog?.item?.(itemId);
    if (item?.kind !== 'camHousing') return [];
    return [
      {
        id: `${assembly.parts[1]}/cam:${index}`,
        centre: position,
        outward: dirOf(assembly.access),
        diameter: item.boreDia,
      },
    ];
  });
}

export function mountedHinges(
  result: Partial<Pick<BuildResult, 'interiors' | 'hardware'>>,
  panels: ReadonlyMap<PartKey, Panel>,
  catalog: SceneCatalog | undefined,
): SceneMountedHinge[] {
  if (!catalog?.item || !result.hardware) return [];
  const hingesByLeaf = Map.groupBy(
    result.hardware.filter(({ assembly }) => assembly.action === 'hinge'),
    ({ assembly }) => assembly.parts[0],
  );
  const hinges: SceneMountedHinge[] = [];
  for (const layout of result.interiors ?? []) {
    for (const leaf of layout.hinged ?? []) {
      const { key, hingeItemId, support, side } = leaf;
      const item = catalog.item(hingeItemId);
      const door = panels.get(key);
      const host = panels.get(support);
      if (item?.kind !== 'hinge' || !door || !host) continue;
      const inward = side === 'L' ? 1 : -1;
      const face = faceTowards(host.placement.axes, side === 'L' ? '+x' : '-x');
      const holes = (part: Panel, purpose: string) =>
        part.machining.filter((hole) => hole.purpose === purpose).map((hole) => toWorld(part.placement, hole));
      const cupScrews = holes(door, 'hingeCupMark');
      const plateScrews = host.machining
        .filter((hole) => hole.purpose === 'hingePlate' && hole.face === face)
        .map((hole) => toWorld(host.placement, hole));
      const cupDiameter = door.machining.find(({ purpose }) => purpose === 'hingeCup')?.dia;
      if (!cupDiameter) continue;
      for (const fact of hingesByLeaf.get(key) ?? []) {
        if (fact.itemId !== hingeItemId) continue;
        const cup = fact.position;
        const rows = plateScrews.filter((hole) => Math.abs(Math.abs(hole.y - cup.y) - 16) < 0.01);
        const [lower, upper] = rows;
        if (rows.length !== 2 || !lower || !upper) continue;
        hinges.push({
          id: `${key}/hinge:${cup.y}`,
          itemId: hingeItemId,
          leafId: key,
          inward,
          cup,
          cupDiameter,
          cupScrews: cupScrews.filter((hole) => Math.abs(hole.y - cup.y) <= 26.01),
          plate: { x: lower.x, y: cup.y, z: (lower.z + upper.z) / 2 },
          plateScrews: rows,
          finish: item.maker === 'GTV' ? 'bright' : 'satin',
        });
      }
    }
  }
  return hinges;
}
