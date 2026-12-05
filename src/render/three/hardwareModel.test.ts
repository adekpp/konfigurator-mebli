import { Box3, Color, Mesh, Vector3 } from 'three';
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
      new Set(['confirmat', 'camHousing', 'camBolt', 'woodDowel', 'hinge', 'hingePlate', 'runner', 'carriage', 'pull']),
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
    expect(buildHardwareModel(item('gemini-wozek-dolny-wd18c'))?.getObjectByName('Rolka wklęsła')).toBeDefined();
    const upper = buildHardwareModel(item('gemini-wozek-gorny-focus'));
    expect(upper?.children.filter(({ name }) => name === 'Rolka prowadząca')).toHaveLength(2);
  });

  it('pokazuje rozstaw TH 52 × 5,5 i mechanizm Sensys', () => {
    const model = buildHardwareModel(item('hettich-sensys-full'));
    const screws = model?.children.filter(({ name }) => name === 'Mocowanie puszki') ?? [];
    expect(screws.map(({ position: { x, z } }) => [x, z])).toEqual([
      [5.5, -26],
      [5.5, 26],
    ]);
    expect(model?.getObjectByName('Obudowa Silent System')).toBeDefined();
  });

  it('odtwarza obrys i wykończenie wybranego uchwytu RAY', () => {
    const longer = buildHardwareModel(item('gtv-ray-192'));
    const graphite = buildHardwareModel(item('gtv-ray-128-graphite'));
    if (!longer || !graphite) throw new Error('Brak modelu RAY');
    const size = new Box3().setFromObject(longer).getSize(new Vector3());
    expect([size.x, size.y]).toEqual([14, 232]);
    expect(size.z).toBeCloseTo(25.5, 6);
    expect(longer.children.slice(1, 3).map(({ position: { y } }) => y)).toEqual([-96, 96]);
    expect(graphite.children[0]).toHaveProperty('material.color', new Color('#6d6c6d'));
    expect(longer.children[0]).toHaveProperty('material.color', new Color('#242422'));
  });
});
