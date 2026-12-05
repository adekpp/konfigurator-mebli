import { Box3, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { hardwareModelFamily } from '@/catalog/hardwareModelFamily';
import { buildHardwareModel } from './hardwareModel';

function item(id: string) {
  const found = defaultCatalog.item(id);
  if (!found) throw new Error(`Brak okucia ${id} w katalogu.`);
  return found;
}

describe('Modele poglądowe okuć', () => {
  it('buduje bryłę dla każdej pozycji oznaczonej na liście jako dostępna', () => {
    const models = defaultCatalog.data.hardware.filter(hardwareModelFamily);
    expect(new Set(models.map(hardwareModelFamily))).toEqual(
      new Set(['confirmat', 'camHousing', 'camBolt', 'woodDowel', 'hinge', 'hingePlate', 'runner']),
    );
    for (const hardware of models) {
      const model = buildHardwareModel(hardware);
      if (!model) throw new Error(`Brak modelu ${hardware.id}.`);
      const size = new Box3().setFromObject(model).getSize(new Vector3());
      expect(
        size.toArray().every((value) => Number.isFinite(value) && value > 0),
        hardware.id,
      ).toBe(true);
      let meshes = 0;
      model.traverse((part) => {
        if (part instanceof Mesh) meshes++;
      });
      expect(meshes, hardware.id).toBeGreaterThan(0);
    }
  });

  it('prowadnice GTV H45 z różnych pozycji katalogu mają różną długość', () => {
    const size = (length: number) => {
      const model = buildHardwareModel(item(`gtv-h45-prestige-${length}`));
      if (!model) throw new Error(`Brak modelu prowadnicy ${length} mm.`);
      const { x, y, z } = new Box3().setFromObject(model).getSize(new Vector3());
      return Math.max(x, y, z);
    };
    expect(size(500)).toBeGreaterThan(size(250));
  });

  it('nie przypisuje modelu wózka do orientacyjnego kompletu Gemini', () => {
    expect(buildHardwareModel(item('gemini-18-zestaw'))).toBeUndefined();
  });
});
