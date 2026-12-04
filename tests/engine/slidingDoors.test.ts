import { describe, expect, it } from 'vitest';
import { defaultCatalog, loadCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import { build } from '@/core/engine/build';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { presets } from '@/state/presets';

describe('dokumenty drzwi przesuwnych', () => {
  it.each([
    { preset: presets.r1a, opening: 1564, count: 2, width: 789, filling: 782, lower: 756, stock: 1700 },
    { preset: presets.r1b, opening: 2364, count: 3, width: 798, filling: 791, lower: 765, stock: 2350 },
  ])(
    'światło $opening mm — wymiary, materiały i lista cięć zgadzają się z silnikiem oraz zakupem sztang',
    ({ preset, opening, count, width, filling, lower, stock }) => {
      const result = build(preset, defaultCatalog);
      const docs = slidingDoorDocuments(preset, result, defaultCatalog);
      expect(docs.complete).toBe(true);
      expect(docs.unplaced).toEqual([]);
      expect(docs.fronts).toHaveLength(1);
      const [front] = docs.fronts;
      expect(front).toMatchObject({ unitCode: 'SZ1', openingWidth: opening, openingHeight: 2164, softClose: false });
      expect(front?.softCloseName).toBeUndefined();
      expect(front?.leaves).toHaveLength(count);
      front?.leaves.forEach((leaf, i) => {
        expect(leaf).toMatchObject({
          number: i + 1,
          channel: i % 2,
          width,
          height: 2122,
          fillings: [
            { label: `SZ1-SK${i + 1}-WP`, width: filling, height: 2120, materialId: 'plyta-wiorowa-18-biala' },
          ],
        });
      });
      expect(docs.cuts.filter((cut) => cut.kind === 'track').map((cut) => cut.length)).toEqual([opening, opening]);
      expect(docs.cuts.filter((cut) => cut.kind === 'profile')).toHaveLength(count * 3);
      const rails = docs.bars.filter((bar) => bar.itemId === 'gemini-18-katownik-mini');
      expect(rails).toHaveLength(1);
      expect(rails[0]?.length).toBe(stock);
      expect(rails[0]?.cuts.map((cut) => cut.length)).toEqual(Array(count).fill(lower));
      for (const row of result.bom.linear.filter((row) => docs.cuts.some((cut) => cut.itemId === row.itemId))) {
        for (const purchase of row.stock) {
          expect(docs.bars.filter((bar) => bar.itemId === row.itemId && bar.length === purchase.length)).toHaveLength(
            purchase.qty,
          );
        }
      }
      expect(docs.warnings.length).toBeGreaterThan(0);
    },
  );

  it('odróżnia projekt bez drzwi od brakującego wypełnienia', () => {
    const empty = presets.empty;
    expect(slidingDoorDocuments(empty, build(empty, defaultCatalog), defaultCatalog)).toMatchObject({
      complete: true,
      fronts: [],
      bars: [],
      cuts: [],
      warnings: [],
    });
    const project = structuredClone(presets.r1a);
    const unit = project.units[0];
    if (!unit) throw Error('Brak szafy we wzorcu');
    unit.materials.fronts = 'nieznana-plyta';
    const docs = slidingDoorDocuments(project, build(project, defaultCatalog), defaultCatalog);
    expect(docs.complete).toBe(false);
    expect(docs.fronts[0]?.leaves.map((leaf) => leaf.fillings)).toEqual([[], []]);
    expect(docs.warnings.join(' ')).toContain('brak formatki');
  });

  it('przypisuje skrzydła, materiały i uwagi do odpowiedniej szafy w zamówieniu zbiorczym', () => {
    const [existing] = presets.r1a.units;
    if (!existing) throw Error('Brak szafy we wzorcu');
    const added = applyCommand(presets.r1a, {
      type: 'addUnit',
      unitType: 'wardrobe',
      dims: { ...existing.dims, w: 2000 },
      construction: existing.construction,
      materials: { ...existing.materials, fronts: 'egger-h1145-st10-18' },
      slidingFront: { systemId: 'sevroll-gemini-18-oaza', leafCount: 2, softClose: true },
    });
    if (!added.ok) throw Error('Nie udało się dodać drugiej szafy');
    const docs = slidingDoorDocuments(added.project, build(added.project, defaultCatalog), defaultCatalog);
    expect(
      docs.fronts.map(({ unitCode, systemId, openingWidth, softClose }) => [
        unitCode,
        systemId,
        openingWidth,
        softClose,
      ]),
    ).toEqual([
      ['SZ1', 'sevroll-gemini-18', 1564, false],
      ['SZ2', 'sevroll-gemini-18-oaza', 1964, true],
    ]);
    expect(docs.fronts[1]?.leaves[0]?.fillings[0]).toMatchObject({
      label: 'SZ2-SK1-WP',
      materialId: 'egger-h1145-st10-18',
      grain: true,
      notes: 'wymiar krytyczny ±0,5',
    });
    expect(docs.fronts[1]).toMatchObject({
      softCloseName: 'Top SV lub Central SV',
      leaves: [{ height: 2120 }, { height: 2120 }],
    });
    expect(
      docs.cuts.filter((cut) => cut.itemId === 'gemini-18-katownik-k2-decor').every((cut) => cut.unitCode === 'SZ2'),
    ).toBe(true);
    expect(docs.orderWarnings.join(' ')).toContain('SZ2');
    expect(docs.orderWarnings.join(' ')).not.toContain('Rzaz');
    expect(docs.warnings.join(' ')).toContain('Rzaz');
  });

  it('zachowuje tor z geometrii mimo braku pasującej sztangi w katalogu', () => {
    const data = structuredClone(defaultCatalog.data);
    const track = data.hardware.find((item) => item.kind === 'track' && item.position === 'top');
    if (track?.kind !== 'track') throw Error('Brak toru we wzorcu');
    track.stockLengths = [700];
    const catalog = loadCatalog(data);
    const docs = slidingDoorDocuments(presets.r1a, build(presets.r1a, catalog), catalog);
    expect(docs.unplaced).toMatchObject([{ itemId: track.id, label: 'SZ1-TG', length: 1564 }]);
    expect(docs.cuts.filter((cut) => cut.itemId === track.id)).toHaveLength(1);
    expect(docs.bars.filter((bar) => bar.itemId === track.id)).toHaveLength(0);
  });
});
