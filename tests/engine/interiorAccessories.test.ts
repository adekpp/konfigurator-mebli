import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectFile } from '@/core/model/file';
import type { Insert, LayoutNode } from '@/core/model/schema';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { presets } from '@/state/presets';
import laguna from '../../fixtures/projects/M5-laguna-rama-gama.json';

type Kit = Extract<Insert, { kind: 'shoeRack' | 'lift' | 'trouserRack' }>;
const shoe: Kit = { kind: 'shoeRack', id: 'w1', systemId: 'gtv-wg-pobuw80-10' };
const pants: Kit = { kind: 'trouserRack', id: 'w2', systemId: 'gtv-wg-wspod80-10' };
const lift: Kit = { kind: 'lift', id: 'w3', systemId: 'gtv-pg-st6083-20' };
const wide: Kit = { ...lift, systemId: 'gtv-pg-st8311520' };
function design(
  insert: Kit,
  width = 800,
  depth = 653,
  { height = 2300, front = false, tree }: { height?: number; front?: boolean; tree?: LayoutNode } = {},
) {
  const project = structuredClone(front ? presets.r1a : presets.empty);
  const unit = project.units[0],
    tier = unit?.bodies[0]?.tiers[0];
  if (!unit || !tier) throw Error('Brak korpusu wzorca.');
  unit.dims = { w: width + 36, h: height, d: depth };
  tier.interior = tree ?? { kind: 'cell', id: 'komora', insert };
  return build(project, defaultCatalog);
}
const codes = (r: ReturnType<typeof design>) => r.diagnostics.map((d) => d.key);
describe('wyposażenie GTV w komorze', () => {
  it.each([shoe, pants, lift, wide])(
    'zakres szerokości $systemId jest domknięty i nie tworzy zakupów poza zakresem',
    (insert) => {
      const kit = defaultCatalog.item(insert.systemId);
      if (kit?.kind !== 'accessoryKit') throw Error('Brak zestawu');
      for (const width of [kit.minWidth, kit.maxWidth]) {
        const r = design(insert, width);
        expect(r.interiors[0]?.accessories).toHaveLength(1);
        expect(r.bom.hardware.find((h) => h.itemId === insert.systemId)).toMatchObject({ qty: 1, unit: 'kpl' });
        expect(r.assemblyPlan.blockers).toEqual([]);
        expect(r.assemblyPlan.steps.find((s) => s.titleKey === 'assembly.accessory')?.instruction).toContain(
          kit.manufacturerCode,
        );
        expect(r.cutList.some((row) => row.partKeys.some((key) => key.includes('/accessory:')))).toBe(false);
      }
      for (const width of [kit.minWidth - 1, kit.maxWidth + 1]) {
        const r = design(insert, width);
        expect(codes(r)).toContain('accessory.width');
        expect(r.bom.hardware.find((h) => h.itemId === insert.systemId)).toBeUndefined();
      }
    },
  );
  it('ELITE: 500 mm strefy użytkowej, 4 mm cofnięcia ramy, 437 mm przed czołem', () => {
    const r = design({ ...shoe, params: { offset: 40 } }, 800, 503);
    const a = r.interiors[0]?.accessories?.[0];
    expect(a).toBeDefined();
    if (!a) return;
    expect(a.bounds.max.z - a.bounds.min.z).toBe(483);
    expect(a.bounds.max.y - a.bounds.min.y).toBe(180);
    expect(a.frontClearance).toBe(437);
    expect(a.bounds.min.y).toBe(158);
    expect(a.movement.max.z - a.bounds.max.z).toBe(441);
    expect(codes(design(shoe, 800, 502))).toContain('accessory.depth');
    expect(codes(design({ ...pants, params: { offset: 3000 } }))).toContain('accessory.height');
  });
  it('pantograf: pozycja końcowa, wysokość pochwytu oraz przestrzeń dla ruchu', () => {
    const r = design(lift, 800, 650);
    const a = r.interiors[0]?.accessories?.[0];
    if (!a) throw Error('Brak pantografu');
    expect(a.movement.max.z).toBe(325 + 70 + 710);
    expect(a.frontClearance).toBe(455);
    expect(a.movement.min.y).toBe(2282 - 30 - 836 + 140 - 892);
    expect(codes(design({ ...lift, params: { offset: 29 } }))).toContain('accessory.headroom');
    expect(codes(design({ ...lift, params: { load: 9 } }))).toContain('accessory.load');
    expect(codes(design(lift, 800, 650, { height: 1400 }))).toContain('accessory.sweep');
    expect(
      buildSceneModel(r, defaultCatalog, a.key).profiles.find((p) => p.id === `${a.key}/1`)?.tiltX,
    ).toBeGreaterThan(1);
  });
  it('sprawdza fizyczne boki, zgodność SKU i pojedyncze ustawienie drzwi', () => {
    const tree: LayoutNode = {
      kind: 'split',
      id: 'split',
      axis: 'x',
      sizes: [{ flex: 1 }, { flex: 1 }],
      children: [
        { kind: 'cell', id: 'L', insert: shoe },
        { kind: 'cell', id: 'R' },
      ],
      dividers: [{ id: 'P', kind: 'virtual' }],
    };
    expect(codes(design(shoe, 1600, 650, { tree }))).toContain('accessory.support');
    expect(codes(design({ ...shoe, systemId: lift.systemId }))).toContain('accessory.sku');
    expect(codes(design({ ...shoe, params: { dawnyWymiar: 60 } }))).toContain('accessory.params');
    expect(codes(design(shoe, 800, 650, { front: true }))).toContain('accessory.passage');
    tree.dividers = [{ id: 'P', kind: 'partition' }];
    const r = design(shoe, 1618, 650, { tree, front: true });
    const a = r.interiors[0]?.accessories?.[0];
    if (!a) throw Error(codes(r).join(','));
    const parked = buildSceneModel(r, defaultCatalog, a.key);
    for (const leaf of parked.leaves) {
      const offset = a.parking[leaf.id] ?? 0;
      expect(leaf.x1 + offset <= a.bounds.min.x || leaf.x0 + offset >= a.bounds.max.x).toBe(true);
    }
  });
  it('parkuje profile i oddzielne tafle Laguny w tym samym ustawieniu co wylot półki', () => {
    const saved = decodeProjectFile(laguna);
    if (!saved.ok) throw Error('Błąd wzorca Laguny');
    const tier = saved.project.units[0]?.bodies[0]?.tiers[0];
    if (!tier) throw Error('Brak korpusu');
    tier.interior = {
      kind: 'split',
      axis: 'x',
      id: 'komora',
      sizes: [{ mm: 760 }, { flex: 1 }],
      dividers: [{ id: 'P', kind: 'partition' }],
      children: [
        { kind: 'cell', id: 'L', insert: shoe },
        { kind: 'cell', id: 'R' },
      ],
    };
    const r = build(saved.project, defaultCatalog);
    expect(r.assemblyPlan.blockers).toEqual([]);
    const a = r.interiors[0]?.accessories?.[0];
    if (!a) throw Error(codes(r).join(','));
    const closed = buildSceneModel(r),
      open = buildSceneModel(r, undefined, a.key);
    const moved = new Map([...open.panels, ...open.profiles].map((box) => [box.id, box]));
    const onLeaves = [...closed.panels, ...closed.profiles].filter((box) => box.leafId);
    expect(onLeaves.some((box) => box.surfaces.includes('mirror'))).toBe(true);
    expect(onLeaves.some((box) => box.leafId && a.parking[box.leafId])).toBe(true);
    for (const box of onLeaves) {
      expect(moved.get(box.id)?.centre.x).toBeCloseTo(box.centre.x + (a.parking[box.leafId ?? ''] ?? 0), 5);
    }
  });
});
