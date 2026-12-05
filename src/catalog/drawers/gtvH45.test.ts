import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { parseCatalogData } from '@/core/catalog/catalog';
import type { DrawerDeriveInput } from '@/core/catalog/types';

const systemId = 'gtv-h45-prestige';
const input: DrawerDeriveInput = {
  openingWidth: 450,
  usableDepth: 460,
  height: 160,
  sideThickness: 18,
  bottomThickness: 3,
  nl: 'auto',
  precision: 0.1,
};
const derive = (changes: Partial<DrawerDeriveInput> = {}) =>
  defaultCatalog.deriveDrawerSystem(systemId, { ...input, ...changes });

describe('GTV H45 PRESTIGE – karta producenta, s. 146–147 i przykłady w docs/fixtures/gtv-h45-prestige.md', () => {
  it('każda obsługiwana długość daje dokładny kod zakupowy pary prowadnic', () => {
    const sizes = [250, 300, 350, 400, 450, 500, 550, 600];
    expect(defaultCatalog.drawerSystem(systemId)?.variants.map((v) => v.nl)).toEqual(sizes);
    for (const nl of sizes) {
      const result = derive({ nl, usableDepth: nl + 10, openingWidth: 250 });
      if (!result.ok) throw new Error(result.reason);
      expect(result.nl).toBe(nl);
      expect(defaultCatalog.item(result.runnerItemId)).toMatchObject({
        kind: 'drawerRunnerPair',
        verified: true,
        unit: 'kpl',
        manufacturerCode: `PK-0-H45-${nl}`,
      });
    }
  });

  it('konstrukcja: przykład LW 450, NL 450, płyta 18 i HDF 3', () => {
    const r = derive();
    expect(r).toMatchObject({
      ok: true,
      nl: 450,
      sideHeight: 122,
      endWidth: 388.6,
      bottomWidth: 422.6,
      bottomDepth: 448,
    });
    if (!r.ok) throw new Error(r.reason);
    expect(r.boxWidth).toBeCloseTo(424.6, 8);
    expect(r.sideClearance).toBeCloseTo(12.7, 8);
  });

  it.each([
    { sideThickness: 18, endWidth: 389, boxWidth: 425, bottomWidth: 423, sideClearance: 12.5 },
    { sideThickness: 18.6, endWidth: 387, boxWidth: 424.2, bottomWidth: 422, sideClearance: 12.9 },
  ])(
    'granica luzu po cięciu przy tAct=$sideThickness i dokładności 1 mm',
    ({ sideThickness, endWidth, boxWidth, bottomWidth, sideClearance }) => {
      const r = derive({ usableDepth: 510, sideThickness, precision: 1 });
      expect(r).toMatchObject({ ok: true, nl: 500, endWidth, bottomWidth, bottomDepth: 498 });
      if (!r.ok) throw new Error(r.reason);
      expect(r.boxWidth).toBeCloseTo(boxWidth, 8);
      expect(r.sideClearance).toBeCloseTo(sideClearance, 8);
    },
  );

  it('obie sąsiednie liczby całkowite przekraczają tolerancję, krok 0,5 mm daje właściwy luz', () => {
    expect(derive({ openingWidth: 449.9, precision: 1 })).toEqual({ ok: false, reason: 'precision' });
    expect(derive({ openingWidth: 449.9, precision: 0.5 })).toMatchObject({ ok: true, endWidth: 388.5 });
  });

  it('SKW na granicy NL sprawdzana po cięciu i z tolerancją prowadnicy', () => {
    expect(derive({ openingWidth: 475.4, nl: 450 })).toMatchObject({ ok: true, boxWidth: 450 });
    expect(derive({ openingWidth: 475.8, nl: 450 })).toMatchObject({ ok: true, boxWidth: 450 });
    expect(derive({ openingWidth: 475.81, nl: 450 })).toEqual({ ok: false, reason: 'width', runnerLength: 450 });
  });

  it('podaje dłuższą prowadnicę tylko wtedy, gdy dobór automatyczny pasuje do komory i kroku cięcia', () => {
    expect(derive({ openingWidth: 475.95, usableDepth: 510, nl: 450 })).toEqual({
      ok: false,
      reason: 'width',
      runnerLength: 450,
      automaticLength: 500,
    });
    expect(derive({ openingWidth: 475.95, usableDepth: 510, nl: 450, precision: 1 })).toEqual({
      ok: false,
      reason: 'width',
      runnerLength: 450,
    });
  });

  it('dobór auto z 10 mm zapasu konstrukcyjnego; zadanego NL nie zastępuje krótszym', () => {
    expect(derive({ usableDepth: 459.9, openingWidth: 400 })).toMatchObject({ ok: true, nl: 400 });
    expect(derive({ usableDepth: 459.9, nl: 450 })).toEqual({ ok: false, reason: 'depth' });
    expect(derive({ usableDepth: 259.9 })).toEqual({ ok: false, reason: 'depth' });
    expect(derive({ nl: 470 })).toEqual({ ok: false, reason: 'length' });
  });

  it('boki muszą pomieścić profil 44,5 mm po odjęciu dna i miejsca do chwytu', () => {
    expect(derive({ height: 82.5 })).toMatchObject({ ok: true, sideHeight: 44.5 });
    expect(derive({ height: 82.4 })).toEqual({ ok: false, reason: 'height' });
    expect(derive({ height: 82.5, precision: 1 })).toEqual({ ok: false, reason: 'height' });
  });

  it('odrzuca pustą skrzynkę, niepoprawne wymiary, błędne systemy i odwołania do okuć', () => {
    expect(derive({ openingWidth: 61.4 })).toEqual({ ok: false, reason: 'widthNarrow' });
    expect(derive({ sideThickness: -1 })).toEqual({ ok: false, reason: 'dimensions' });
    expect(derive({ usableDepth: Number.NaN })).toEqual({ ok: false, reason: 'dimensions' });
    expect(defaultCatalog.deriveDrawerSystem('inny', input)).toEqual({ ok: false, reason: 'unknownSystem' });
    const system = defaultCatalog.drawerSystem(systemId);
    if (!system) throw new Error(systemId);
    for (const variants of [
      [{ nl: 450, itemId: 'brak' }],
      [{ nl: 450, itemId: 'wkret-3.5x16' }],
      [
        { nl: 450, itemId: 'gtv-h45-prestige-450' },
        { nl: 450, itemId: 'gtv-h45-prestige-500' },
      ],
    ]) {
      expect(parseCatalogData({ ...defaultCatalog.data, drawerSystems: [{ ...system, variants }] }).ok).toBe(false);
    }
  });
});
