import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectFile } from '@/core/model/file';
import type { Filling } from '@/core/model/schema';
import fixture from '../../../fixtures/projects/M5-laguna-rama-gama.json';

const system = 'laguna-rama-gama';
function section(kind: Filling['kind'], id = kind): Filling {
  return { kind, id, height: { flex: 1 } };
}
function example() {
  const parsed = decodeProjectFile(fixture);
  if (!parsed.ok) throw new Error('Błąd schematu przykładu Laguna w M5');
  const project = parsed.project;
  const front = project.units[0]?.fronts[0];
  if (front?.kind !== 'sliding') throw new Error('Brak drzwi w przykładzie Laguna');
  return { project, front };
}
describe('RAMA 88820000 na torze GAMA, tabela L1 s. 1 i przekroje L1 s. 1–3', () => {
  it.each([
    [2, 894, 902.5, 865, 864.5],
    [3, 599.3, 608.3, 570.3, 570.3],
    [4, 452.3, 461.3, 423.3, 423.3],
  ] as const)('wyprowadza oba typy skrzydeł dla n=%i, S=1800 i H=2200', (n, boardW, mirrorW, boardRail, mirrorRail) => {
    const result = defaultCatalog.deriveSlidingSystem(system, {
      s: 1800,
      h: 2200,
      n,
      precision: 0.1,
      softClose: false,
      leaves: [{ fillings: [section('board')] }, { fillings: [section('mirror')] }],
    });
    expect(result?.leafH).toBe(2153);
    const [board, mirror] = result?.leaves ?? [];
    expect(board?.frame?.sections).toEqual([{ width: boardW, height: 2072, y: 40.5 }]);
    expect(mirror?.frame?.sections).toEqual([{ width: mirrorW, height: 2081, y: 36 }]);
    expect(board?.frame?.railLength).toBe(boardRail);
    expect(mirror?.frame?.railLength).toBe(mirrorRail);
    expect(result?.leaves.at(-1)?.x1).toBeCloseTo(1800);
    expect((board?.x1 ?? 0) - (mirror?.x0 ?? 0)).toBeCloseTo(34);
    expect(result?.frontClearance).toBe(92.2);
    expect(result?.tracks.map((t) => t.section)).toEqual([
      { depth: 77.2, height: 40, frontOffset: 0 },
      { depth: 51.7, height: 15.3, frontOffset: 13.5 },
    ]);
  });

  it('łączy szkło i płytę w jednej ramie, z osobnymi etykietami i właściwym odbiorcą', () => {
    const { project } = example();
    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const [mixed, mirror] = result.sliding[0]?.leaves ?? [];
    const layout = result.sliding[0];
    expect((layout?.opening.y1 ?? 0) - (layout?.leafY1 ?? 0)).toBeCloseTo(26);
    expect((mirror?.zCentre ?? 0) - (mixed?.zCentre ?? 0)).toBeCloseTo(38);
    expect(mixed?.fillings.map((p) => [p.kind, p.width, p.height, p.thickness, result.partLabels[p.key]])).toEqual([
      ['board', 876, 900, 18, 'SZ1-SK1-WP1'],
      ['mirror', 885, 1234, 4, 'SZ1-SK1-WP2'],
    ]);
    expect(mirror?.fillings.map((p) => [p.kind, p.width, p.height])).toEqual([['mirror', 885, 2145]]);
    expect(result.panels.filter((p) => p.role === 'slidingFilling')).toHaveLength(1);
    const [bottom, top] = mixed?.fillings ?? [];
    expect((top?.bounds.min.y ?? 0) - (bottom?.bounds.max.y ?? 0)).toBeCloseTo(6.2);
    const divider = mixed?.profiles?.find((p) => p.role === 'divider');
    expect(result.linear.find((p) => p.key === divider?.key)?.length).toBe(847);
    expect(result.bom.hardware.find((row) => row.itemId === 'laguna-rama-kliny-szklo')?.qty).toBe(2);
    expect(result.bom.linear.find((row) => row.itemId === 'laguna-rama-ramiak')?.cuts).toHaveLength(4);
    expect(mirror?.fillingMassKg).toBeCloseTo(0.885 * 2.145 * 10, 8);
  });
  it('porównuje masę wszystkich segmentów z limitem kompletnego skrzydła', () => {
    const { project } = example();
    const unit = project.units[0];
    if (!unit) throw new Error('Brak szafy w przykładzie Laguna');
    unit.dims.w = 4000;
    unit.dims.h = 3000;
    const result = build(project, defaultCatalog);
    const key = result.sliding[0]?.leaves[0]?.fillings[0]?.key;
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        key: 'sliding.leafWeight',
        severity: 'error',
        targets: { parts: [key] },
      }),
    );
  });

  it('rozróżnia kliny do płyty 16 mm i szkła, odrzuca zły materiał, wysokość i nieobsługiwany domykacz', () => {
    const { project, front } = example();
    const base = front.leaves[0]?.fillings[0];
    if (!base) throw new Error('Brak dolnego wypełnienia w przykładzie Laguna');
    base.materialId = 'kronospan-8685-sm-16';
    const changed = build(project, defaultCatalog);
    expect(changed.sliding[0]?.leaves[0]?.fillings[0]?.thickness).toBe(16);
    expect(changed.bom.hardware.find((row) => row.itemId === 'laguna-rama-kliny-16')?.qty).toBe(1);
    base.materialId = 'hdf-3-bialy';
    let bad = build(project, defaultCatalog);
    expect(bad.diagnostics.some((d) => d.key === 'sliding.frameMaterial')).toBe(true);
    expect(bad.sliding[0]?.leaves[0]?.fillings).toHaveLength(0);
    base.materialId = 'plyta-wiorowa-18-biala';
    base.height = { mm: 2200 };
    front.softClose = true;
    bad = build(project, defaultCatalog);
    expect(bad.diagnostics.map((d) => d.key)).toEqual(
      expect.arrayContaining(['sliding.frameHeights', 'sliding.frameSoftClose']),
    );
  });
  it('zachowuje przekrój dwóch identycznych wypełnień, niezależnie od kolejności pozostałych skrzydeł', () => {
    const result = defaultCatalog.deriveSlidingSystem(system, {
      s: 1800,
      h: 2200,
      n: 2,
      precision: 0.1,
      softClose: false,
      leaves: [{ fillings: [section('board'), section('board')] }, { fillings: [section('mirror'), section('glass')] }],
    });
    for (const [i, gap] of [11.2, 2.2].entries()) {
      const [below, above] = result?.leaves[i]?.frame?.sections ?? [];
      expect((above?.y ?? 0) - (below?.y ?? 0) - (below?.height ?? 0)).toBeCloseTo(gap, 5);
    }
    for (const n of [1, 9, 2.5])
      expect(defaultCatalog.deriveSlidingSystem(system, { s: 1800, h: 2200, n, softClose: false })).toBeUndefined();
  });
});
