import { describe, expect, it } from 'vitest';
import { type DrawerDeriveInput, DrawerSystemDataSchema } from '@/core/catalog/types';
import { grassDynaproHardware, grassDynaproSystem } from './grassDynapro';
import { deriveUndermountDrawer } from './undermount';

const base: DrawerDeriveInput = {
  placement: 'external',
  openingWidth: 450,
  usableDepth: 503,
  height: 160,
  sideThickness: 16,
  bottomThickness: 16,
  nl: 'auto',
  precision: 1,
};
const derive = (input: Partial<DrawerDeriveInput> = {}) =>
  deriveUndermountDrawer({ ...base, ...input }, grassDynaproSystem);

// GRASS Dynapro, s. 12–13, https://www.grass.eu/fileadmin/user_upload/grass.eu/Downloads/Dynapro/BRO_Dynapro_10-2023_EN_screen.pdf#page=13
describe('GRASS Dynapro Soft-close EB 21 500 mm', () => {
  it('wiąże prowadnicę 40 kg z zestawem 2D i otworami montażowymi', () => {
    expect(DrawerSystemDataSchema.safeParse(grassDynaproSystem).success).toBe(true);
    expect(grassDynaproSystem.maxLoadKg).toBe(40);
    expect(grassDynaproHardware).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'grass-dynapro-40-500', manufacturerCode: 'F130107820', unit: 'kpl' }),
        expect.objectContaining({ id: 'grass-dynapro-2d', manufacturerCode: 'F134117193', unit: 'kpl' }),
      ]),
    );
    expect(derive()).toMatchObject({
      ok: true,
      nl: 500,
      runnerItemId: 'grass-dynapro-40-500',
      endWidth: 408,
      endLimits: { min: 406.5, max: 408 },
      sideClearance: 5,
      boxWidth: 440,
      bottomWidth: 408,
      bottomDepth: 458,
      undermount: { boxDepth: 490, screwOffsets: [37, 69, 293, 325] },
    });
  });

  it('rozróżnia katalogowe minima głębokości 503 i 521 mm', () => {
    expect(derive({ usableDepth: 502.9 })).toEqual({ ok: false, reason: 'depth' });
    expect(derive({ usableDepth: 503 }).ok).toBe(true);
    expect(derive({ placement: 'internal', usableDepth: 520.9 })).toEqual({ ok: false, reason: 'depth' });
    expect(derive({ placement: 'internal', usableDepth: 521 }).ok).toBe(true);
  });

  it('sprawdza światło skrzynki i grubość boku', () => {
    expect(derive({ openingWidth: 179.9 })).toEqual({ ok: false, reason: 'widthNarrow' });
    expect(derive({ openingWidth: 180 })).toMatchObject({ ok: true, endWidth: 138 });
    expect(derive({ sideThickness: 16.1 })).toEqual({ ok: false, reason: 'undermountMaterials' });
  });
});
