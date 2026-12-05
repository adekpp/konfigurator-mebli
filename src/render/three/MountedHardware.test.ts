import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import { decodeProjectJson } from '@/core/model/file';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { presets } from '@/state/presets';
import { FurnitureBuilder } from './FurnitureBuilder';

function wardrobe(systemId = 'blum-clip-top-110') {
  const file = new URL('../../../fixtures/projects/R3-szafa-uchylna.json', import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error('Brak wzorca R3');
  const front = decoded.project.units[0]?.fronts[0];
  if (front?.kind !== 'hinged') throw new Error('Brak drzwi uchylnych');
  front.hingeSystemId = systemId;
  const result = build(decoded.project, defaultCatalog);
  return { result, scene: buildSceneModel(result, defaultCatalog) };
}

it.each(['blum-clip-top-110', 'gtv-echc-prestige', 'hettich-sensys-110'])(
  'umieszcza puszki i prowadniki %s na obu stronach',
  (id) => {
    const { result, scene } = wardrobe(id);
    const leaves = result.interiors.flatMap(({ hinged }) => hinged ?? []);
    const hinges = scene.mountedHinges ?? [];
    expect(new Set(hinges.map(({ inward }) => inward))).toEqual(new Set([1, -1]));
    expect(hinges).toHaveLength(leaves.reduce((count, { hinges }) => count + hinges.length, 0));
    for (const hinge of hinges) {
      const leaf = leaves.find(({ key }) => key === hinge.leafId);
      const host = result.panels.find(({ key }) => key === leaf?.support);
      if (!host) throw new Error('Prowadnik nie ma formatki podparcia');
      const plateHoles = host.machining.filter(({ purpose }) => purpose === 'hingePlate');
      expect(hinge).toMatchObject({ cupDiameter: 35, cupScrews: [expect.anything(), expect.anything()] });
      expect(hinge.plateScrews).toHaveLength(2);
      expect(plateHoles.map((hole) => toWorld(host.placement, hole))).toEqual(
        expect.arrayContaining([...hinge.plateScrews]),
      );
      expect(result.hardware).toContainEqual(expect.objectContaining({ itemId: hinge.itemId, position: hinge.cup }));
      expect(hinge.plate.y).toBe(hinge.cup.y);
      expect(hinge.plate.z).toBeLessThan(hinge.cup.z);
    }
  },
);

it('przełącza widok okuć bez zmiany położenia już otwartych elementów', () => {
  const { scene } = wardrobe();
  const hinge = scene.mountedHinges?.[0];
  const runner = scene.mountedRunners?.[0];
  const axis = scene.leaves.find(({ id }) => id === hinge?.leafId)?.hinge;
  if (!hinge || !runner || !axis) throw new Error('Brak zawiasu lub prowadnicy we wzorcu');
  expect(runner.itemId).toMatch(/^gtv-h45-prestige-\d{3}$/);
  const angle = axis.angle;
  const offset = 123;
  const builder = new FurnitureBuilder();
  try {
    builder.update(scene);
    expect(builder.group.getObjectByName('mounted-hardware')).toBeUndefined();
    builder.setHardwareVisible(true, scene, new Map([[hinge.leafId, angle]]), new Map([[runner.drawerId, offset]]));
    const details = builder.group.getObjectByName('mounted-hardware');
    const plate = details?.getObjectByName(`${hinge.id}/plate`);
    const cup = details?.getObjectByName(`${hinge.id}/cup`);
    const arm = details?.getObjectByName(`${hinge.id}/arm`);
    const fixedRunner = details?.getObjectByName(runner.box.id);
    const drawerTrack = fixedRunner?.getObjectByName(`${runner.box.id}/moving`);
    expect(plate?.position.toArray()).toEqual([hinge.plate.x, hinge.plate.y, hinge.plate.z]);
    const open = new Vector3(hinge.cup.x - axis.x, 0, hinge.cup.z - axis.z)
      .applyAxisAngle(new Vector3(0, 1, 0), (angle * Math.PI) / 180)
      .add(new Vector3(axis.x, hinge.cup.y, axis.z));
    expect(cup?.position.distanceTo(open)).toBeCloseTo(0, 8);
    expect(arm?.scale.x).toBeGreaterThan(0);
    expect(fixedRunner?.position.z).toBe(runner.box.centre.z);
    expect(drawerTrack?.position.z).toBe(offset);

    builder.setLeafOffset(hinge.leafId, 0);
    builder.setDrawerOffset(runner.drawerId, 0);
    expect(cup?.position.toArray()).toEqual([hinge.cup.x, hinge.cup.y, hinge.cup.z]);
    expect(drawerTrack?.position.z).toBe(0);
    expect(fixedRunner?.position.z).toBe(runner.box.centre.z);
    builder.setHardwareVisible(false, scene, new Map(), new Map());
    expect(details?.visible).toBe(false);
  } finally {
    builder.dispose();
  }
});

it.each(['hettich-quadro-v6', 'grass-dynapro-40'])('mocuje %s pod dnem i wysuwa tylko ruchomy człon', (systemId) => {
  const project = structuredClone(presets.empty);
  const unit = project.units[0];
  const tier = unit?.bodies[0]?.tiers[0];
  if (!unit || tier?.interior.kind !== 'cell') throw new Error('Brak pustego korpusu');
  unit.dims = { w: 600, h: 850, d: 600 };
  tier.interior.insert = {
    id: `n${project.nextId++}`,
    kind: 'drawers',
    items: [{ id: `n${project.nextId++}`, height: { mm: 200 } }],
    systemId,
    nl: 500,
    spacer: 'auto',
    placement: 'internal',
  };
  const result = build(project, defaultCatalog);
  const drawer = result.interiors.flatMap(({ drawers }) => drawers)[0];
  const scene = buildSceneModel(result, defaultCatalog);
  const runners = scene.mountedRunners ?? [];
  const bottom = result.panels.find(({ key }) => key === drawer?.bottom);
  if (!bottom || !drawer?.undermount) throw new Error('Brak skrzynki z prowadnicą ukrytą');
  expect(runners).toHaveLength(2);
  expect(runners.map(({ inward }) => inward)).toEqual([1, -1]);

  const builder = new FurnitureBuilder();
  try {
    builder.update(scene);
    builder.setHardwareVisible(true, scene, new Map(), new Map());
    builder.setDrawerOffset(drawer.id, 120);
    for (const { box, underneath } of runners) {
      expect(underneath).toBe(true);
      expect(box.centre.y + box.size.y / 2).toBe(drawer.runnerY);
      expect(box.centre.y - box.size.y / 2).toBeLessThan(panelWorldBox(bottom.placement, bottom).min.y);
      expect(box.centre.z + box.size.z / 2).toBe(drawer.undermount.runnerFront);
      expect(box.size.z).toBe(500);
      const fixed = builder.group.getObjectByName(box.id);
      expect(fixed?.position.z).toBe(box.centre.z);
      expect(fixed?.getObjectByName(`${box.id}/moving`)?.position.z).toBe(120);
      expect(fixed?.getObjectByName(`${box.id}/damper`)).toBeDefined();
    }
  } finally {
    builder.dispose();
  }
});

it('pokazuje mimośrody Minifix na powierzchni wskazanej w planie montażu', () => {
  const file = new URL('../../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok || !decoded.project.units[0]) throw new Error('Brak wzorca R1a');
  decoded.project.units[0].construction.connector = { systemId: 'minifix-15-m200', autoSwitch: false };
  const result = build(decoded.project, defaultCatalog);
  const scene = buildSceneModel(result, defaultCatalog);
  const cams = scene.mountedCams ?? [];
  expect(cams.length).toBeGreaterThan(0);
  expect(cams).toHaveLength(
    result.hardware.filter(({ itemId }) => defaultCatalog.item(itemId)?.kind === 'camHousing').length,
  );
  const builder = new FurnitureBuilder();
  try {
    builder.update(scene);
    builder.setHardwareVisible(true, scene, new Map(), new Map());
    for (const { id, centre, outward, diameter } of cams) {
      const mesh = builder.group.getObjectByName(id);
      expect(mesh?.position.toArray()).toEqual([centre.x, centre.y, centre.z]);
      expect(mesh?.children[0]?.scale.x).toBe(diameter);
      const direction = new Vector3(0, 1, 0).applyQuaternion(mesh?.quaternion ?? builder.group.quaternion);
      expect(direction.distanceTo(new Vector3(outward.x, outward.y, outward.z))).toBeCloseTo(0, 8);
    }
  } finally {
    builder.dispose();
  }
});
