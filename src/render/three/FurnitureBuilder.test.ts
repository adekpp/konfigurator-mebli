import { type Mesh, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { axis6 } from '@/core/geometry/axis6';
import type { SceneBox } from '@/render/scene/buildSceneModel';
import { FurnitureBuilder } from './FurnitureBuilder';

it('zachowuje mesha przy edycji, skaluje mm na metry i zwalnia zasoby', () => {
  const builder = new FurnitureBuilder();
  const panel: SceneBox = {
    id: 'panel',
    partKey: 'panel',
    leafId: 'leaf',
    centre: { x: 200, y: 1200, z: 600 },
    size: { x: 2000, y: 400, z: 18 },
    axes: axis6('-y', '-x', '-z'),
    surfaces: ['raw', 'raw', 'band', 'raw', 'laminate', 'laminate'],
  };
  builder.update({ panels: [panel], profiles: [], leaves: [] });
  const mesh = builder.group.children[0] as Mesh;
  expect(mesh.position.toArray()).toEqual([0.2, 1.2, 0.6]);
  mesh.geometry.computeBoundingBox();
  mesh.updateMatrixWorld(true);
  const worldSize = mesh.geometry.boundingBox?.clone().applyMatrix4(mesh.matrixWorld).getSize(new Vector3());
  expect(worldSize?.x).toBeCloseTo(0.4, 4);
  expect(worldSize?.y).toBeCloseTo(2, 4);
  expect(worldSize?.z).toBeCloseTo(0.018, 4);
  const geometryDispose = vi.spyOn(mesh.geometry, 'dispose');

  builder.highlight(null, 'panel');
  expect(mesh.children[0]?.visible).toBe(true);
  builder.setLeafOffset('leaf', 250);
  expect(mesh.position.x).toBe(0.45);
  builder.update({ panels: [{ ...panel, centre: { ...panel.centre, x: 300 } }], profiles: [], leaves: [] });
  expect(builder.group.children[0]).toBe(mesh);
  expect(mesh.position.x).toBe(0.3);
  builder.dispose();
  expect(builder.group.children).toHaveLength(0);
  expect(geometryDispose).toHaveBeenCalledOnce();
});
