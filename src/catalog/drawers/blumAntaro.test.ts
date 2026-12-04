import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import type { DrawerDeriveInput } from '@/core/catalog/types';

const setup: DrawerDeriveInput = {
  openingWidth: 564,
  usableDepth: 503,
  height: 140,
  sideThickness: 16,
  bottomThickness: 16,
  nl: 500,
  precision: 1,
};
const derive = (heightClass: string, changes: Partial<DrawerDeriveInput> = {}) =>
  defaultCatalog.deriveDrawerSystem(`blum-tandembox-antaro-${heightClass}`, { ...setup, ...changes });
describe('Blum TANDEMBOX antaro 578M, katalog 2024/25, s. 298–303, 334', () => {
  it.each([
    ['m', 83.6, 84, 106],
    ['k', 115.6, 116, 136.5],
  ] as const)('liczy %s, LW 564, NL 500', (c, side, back, minSlot) => {
    expect(derive(c, { height: minSlot })).toMatchObject({
      ok: true,
      nl: 500,
      runnerItemId: 'blum-578-500',
      sideHeight: side,
      endWidth: 477,
      bottomDepth: 476,
      bottomWidth: 489,
      metal: { frontLength: 432, sides: `blum-378-${c}-500`, screwOffsets: [37, 261, 293] },
    });
    expect(defaultCatalog.drawerSystem(`blum-tandembox-antaro-${c}`)?.metal?.backHeight).toBe(back);
    expect(derive(c, { height: minSlot - 0.1 })).toEqual({ ok: false, reason: 'height' });
  });
  it.each([
    [270, [37, 115, 133]],
    [300, [37, 133, 165]],
    [350, [37, 133, 165]],
    [400, [37, 165, 229]],
    [450, [37, 165, 261]],
    [500, [37, 261, 293]],
    [550, [37, 261, 293]],
    [600, [37, 261, 293]],
  ] as const)('wiąże długość %i z pozycjami wkrętów Ø4 i obydwoma SKU', (nl, holes) => {
    expect(derive('m', { nl: 'auto', usableDepth: nl + 3 })).toMatchObject({
      ok: true,
      nl,
      metal: { screwOffsets: holes },
    });
    expect(derive('m', { nl, usableDepth: nl + 2.9 })).toEqual({ ok: false, reason: 'depth' });
    expect(defaultCatalog.item(`blum-578-${nl}`)?.manufacturerCode).toBe(`578.${nl}1M`);
    expect(defaultCatalog.item(`blum-378-k-${nl}`)?.manufacturerCode).toBe(`378K${nl}2SA`);
  });
  it('odrzuca niewłaściwą płytę, brak odcinka frontu i długości innego udźwigu', () => {
    expect(derive('m', { nl: 650 })).toMatchObject({ ok: false, reason: 'length' });
    expect(derive('k', { bottomThickness: 3 })).toMatchObject({ ok: false, reason: 'metalMaterials' });
    expect(derive('k', { openingWidth: 1169 })).toMatchObject({ ok: false, reason: 'metalWidth' });
    expect(derive('k', { openingWidth: 1168 })).toMatchObject({ ok: true, metal: { frontLength: 1036 } });
    expect(derive('m', { openingWidth: 500.4 })).toMatchObject({ ok: false, reason: 'precision' });
  });
});
