import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import type { Panel } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate } from '@/core/geometry/vec';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { FurnitureBuilder, MM_TO_METRES } from '@/render/three/FurnitureBuilder';
import { presets } from '@/state/presets';

const boxOf = (panel: Panel) => panelWorldBox(panel.placement, panel);

describe('korpus z blatem nałożonym na boki', () => {
  it('rozdziela szuflady i drzwi na wspólnej przegrodzie oraz mocuje zawiasy poniżej blatu', () => {
    const project = structuredClone(presets.r7);
    const unit = project.units[0];
    const layout = unit?.bodies[0]?.tiers[0]?.interior;
    if (!unit || layout?.kind !== 'split') throw new Error('Brak komór szafki R7');

    unit.dims.h = 1050;
    unit.construction.top = 'over';
    for (const cell of layout.children) {
      if (cell.kind === 'cell' && cell.insert?.kind === 'drawers' && cell.insert.items[0]) {
        cell.insert.items[0].height = { mm: 314 };
      }
    }
    unit.fronts.push({
      id: 'n14',
      kind: 'hinged',
      covers: 'n7',
      hingeSystemId: 'blum-clip-top-110',
      style: 'overlay',
      leaves: 2,
    });
    project.nextId = 15;

    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const top = result.panels.find(({ role }) => role === 'top');
    if (!top) throw new Error('Brak blatu');
    const underside = boxOf(top).min.y;
    const drawerFacades = result.panels.filter(({ role }) => role === 'drawerFacade').map(boxOf);
    const doors = result.interiors.flatMap(({ hinged }) => hinged ?? []);
    expect(drawerFacades).toHaveLength(2);
    expect(doors).toHaveLength(2);
    for (const door of doors) {
      expect(door.variant).toBe('half');
      expect(door.hinges).toHaveLength(3);
      expect(door.bounds.max.y).toBeLessThanOrEqual(underside - 2);
      expect(door.hinges.every((y) => y + 22.5 < underside)).toBe(true);
      expect(drawerFacades.some((bounds) => boxesInterpenetrate(door.bounds, bounds))).toBe(false);
    }

    const scene = buildSceneModel(result, defaultCatalog);
    const preview = new FurnitureBuilder();
    preview.update(scene);
    try {
      for (const leaf of scene.leaves) {
        const mesh = preview.group.children.find((part) => part.userData.boxId === leaf.partKey);
        if (!(mesh instanceof Mesh) || !leaf.hinge) throw new Error('Brak skrzydła z zawiasem w modelu 3D');
        mesh.geometry.computeBoundingBox();
        const bounds = mesh.geometry.boundingBox;
        if (!bounds) throw new Error('Brak obrysu skrzydła');
        for (const travel of [0, 0.5, 1]) {
          preview.setLeafOffset(leaf.id, leaf.hinge.angle * travel);
          mesh.updateMatrixWorld(true);
          const clearance = underside - bounds.clone().applyMatrix4(mesh.matrixWorld).max.y / MM_TO_METRES;
          expect(clearance).toBeGreaterThan(1.99);
        }
      }
    } finally {
      preview.dispose();
    }
  });

  it('opiera blat bez szczeliny także przy połówkowym wysunięciu nóżek', () => {
    const project = structuredClone(presets.r7);
    const unit = project.units[0];
    if (!unit) throw new Error('Brak szafki R7');
    unit.construction.top = 'over';
    unit.construction.base = { kind: 'legs', legSystemId: 'gtv-sqa100-01', h: 100.5 };
    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const side = result.panels.find(({ role }) => role === 'sideLeft');
    const top = result.panels.find(({ role }) => role === 'top');
    if (!side || !top) throw new Error('Brak płyt korpusu');
    const topBox = boxOf(top);
    expect(topBox.min.y).toBe(boxOf(side).max.y);
    expect(topBox.max.y).toBeGreaterThan(unit.dims.h - project.cuttingService.precision);
    expect(topBox.max.y).toBeLessThanOrEqual(unit.dims.h);
  });
});
