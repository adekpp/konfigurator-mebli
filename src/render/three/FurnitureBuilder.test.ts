import { BoxGeometry, type Mesh, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { axis6 } from '@/core/geometry/axis6';
import type { SceneBox } from '@/render/scene/buildSceneModel';
import { boardTextureGeometry } from './boardTextures';
import { FurnitureBuilder } from './FurnitureBuilder';

const panel: SceneBox = {
  id: 'panel',
  partKey: 'panel',
  leafId: 'leaf',
  centre: { x: 200, y: 1200, z: 600 },
  size: { x: 2000, y: 400, z: 18 },
  axes: axis6('-y', '-x', '-z'),
  surfaces: ['raw', 'raw', 'band', 'raw', 'laminate', 'laminate'],
};

it('zachowuje mesha przy edycji, skaluje mm na metry i zwalnia zasoby', () => {
  const builder = new FurnitureBuilder();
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

it('podświetla wszystkie formatki diagnostyki bez zmiany zaznaczenia', () => {
  const builder = new FurnitureBuilder();
  const panels = ['warn-1', 'warn-2', 'selected', 'hover'].map((key) => ({ ...panel, id: key, partKey: key }));
  builder.update({ panels, profiles: [], leaves: [] });
  const orders = () => builder.group.children.map(({ children }) => children[0]?.renderOrder);
  const visibility = () => builder.group.children.map(({ children }) => children[0]?.visible);

  builder.highlight('hover', 'selected', ['warn-1', 'warn-2']);
  expect(visibility()).toEqual([true, true, true, true]);
  expect(orders()).toEqual([3, 3, 2, 1]);
  builder.highlight(null, 'selected');
  expect(visibility()).toEqual([false, false, true, false]);
  builder.dispose();
});

it('skaluje usłojenie w milimetrach i zachowuje je wzdłuż długości formatki', () => {
  const cube = new BoxGeometry();
  const wood: SceneBox = { ...panel, surfaces: ['raw', 'raw', 'band', 'raw', 'wood', 'wood'], faceFinish: 'oak' };
  const full = boardTextureGeometry(cube, wood);
  const shorter = boardTextureGeometry(cube, { ...wood, size: { ...panel.size, x: 1000 } });
  const groove = boardTextureGeometry(cube, {
    ...wood,
    size: { ...panel.size, y: 200 },
    textureOffset: { x: 0, y: 200, z: 0 },
  });
  const fullUV = full.getAttribute('uv');
  const shortUV = shorter.getAttribute('uv');
  const grooveUV = groove.getAttribute('uv');
  expect(fullUV.getX(16)).toBeCloseTo(fullUV.getX(17));
  expect(fullUV.getY(17) - fullUV.getY(16)).toBeCloseTo(2000 / 1800);
  expect(shortUV.getY(17) - shortUV.getY(16)).toBeCloseTo(1000 / 1800);
  expect(fullUV.getX(16) - grooveUV.getX(18)).toBeCloseTo(200 / 1800);
  for (const geometry of [cube, full, shorter, groove]) geometry.dispose();
});
