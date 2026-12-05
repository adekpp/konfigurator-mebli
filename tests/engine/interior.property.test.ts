import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { solveInterior } from '@/core/engine/layout/solve';
import { faceTowards, panelWorldBox } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate } from '@/core/geometry/vec';
import { decodeProjectJson } from '@/core/model/file';

const R1A = 'R1a-szafa-przesuwna-2s.json';
const R1B = 'R1b-szafa-przesuwna-3s.json';

function fixtureInput(file: string, overlapCentres: readonly number[]) {
  const text = readFileSync(new URL(`../../fixtures/projects/${file}`, import.meta.url), 'utf8');
  const decoded = decodeProjectJson(text);
  if (!decoded.ok) throw new Error(`Nie można odczytać wzorca ${file}`);
  const unit = decoded.project.units[0];
  const body = unit?.bodies[0];
  const tier = body?.tiers[0];
  if (!unit || !body || !tier) throw new Error(`Wzorzec ${file} nie zawiera wnętrza`);
  return {
    prefix: `${unit.id}/${body.id}.${tier.id}`,
    unit,
    root: tier.interior,
    opening: { x0: 18, x1: unit.dims.w - 18, y0: 118, y1: 2282, zRear: 3, zFront: 650 },
    catalog: defaultCatalog,
    precision: decoded.project.cuttingService.precision,
    frontClearance: 95,
    overlapCentres,
  };
}

describe('solveInterior', () => {
  it('odtwarza formatki i drążek R1a z ręcznych wyliczeń', () => {
    const result = solveInterior(fixtureInput(R1A, [800]));
    expect(result.diagnostics).toEqual([]);
    expect(result.partitionCentres).toEqual([800]);
    expect(result.panels.map(({ role, l, w, t }) => [role, l, w, t])).toEqual([
      ['partition', 2164, 552, 18],
      ['fixedShelf', 773, 552, 18],
      ...Array.from({ length: 4 }, () => ['adjShelf', 771, 550, 18]),
    ]);
    const adjustable = result.panels.filter((panel) => panel.role === 'adjShelf');
    expect(adjustable.map((panel) => panelWorldBox(panel.placement, panel).min.y)).toEqual([537, 974, 1410, 1846]);
    for (const panel of result.panels) {
      expect(faceTowards(panel.placement.axes, '+z')).toBe('D1');
      expect(faceTowards(panel.placement.axes, panel.role === 'partition' ? '-x' : '-y')).toBe('A');
    }
    expect(result.linear.map(({ length }) => length)).toEqual([770]);
    expect(result.rails).toMatchObject([
      { from: { x: 19.5, y: 1863, z: 279 }, width: 15, height: 30, hangingHeight: 1730 },
    ]);
    expect(result.hardware.map(({ position }) => position)).toEqual([
      { x: 18, y: 1863, z: 279 },
      { x: 791, y: 1863, z: 279 },
    ]);
  });

  it('odtwarza zakładki, formatki oraz trzy drążki R1b', () => {
    const centres = [809.5, 1590.5];
    const result = solveInterior(fixtureInput(R1B, centres));
    expect(result.diagnostics).toEqual([]);
    expect(result.partitionCentres).toEqual(centres);
    const columns = result.nodes.filter(({ parentId }) => parentId === 'n4');
    expect(columns.map(({ bounds: { min, max } }) => max.x - min.x)).toEqual([782.5, 763, 782.5]);
    const partitions = result.panels.filter((p) => p.role === 'partition');
    expect(partitions.map((p) => panelWorldBox(p.placement, p).min.x)).toEqual([800.5, 1581.5]);
    const shelves = result.panels.filter((p) => p.role !== 'partition');
    expect(shelves.map(({ l, w }) => [l, w])).toEqual([
      [782, 552],
      [761, 550],
      [761, 550],
      [761, 550],
      [761, 550],
      [782, 552],
    ]);
    expect(result.linear.map(({ length }) => length)).toEqual([779, 779, 779]);
    expect(result.rails.map(({ from, hangingHeight }) => [from.y, from.z, hangingHeight])).toEqual([
      [1863, 279, 1730],
      [1150, 279, 1017],
      [2241, 279, 1017],
    ]);
    expect(result.hardware).toHaveLength(6);
  });

  it('uwzględnia rzeczywistą grubość płyty nadpisanej na przegrodzie i jej cofnięcie', () => {
    const input = fixtureInput(R1A, [800]);
    if (input.root.kind !== 'split' || !input.root.dividers[0]) throw new Error('Brak przegrody');
    input.root.dividers[0].setback = 20;
    input.unit.overrides = { 'n1/n2.n3/div:n20': { boardId: 'hdf-3-bialy' } };
    const result = solveInterior(input);
    const partition = result.panels.find(({ role }) => role === 'partition');
    if (!partition) throw new Error('Brak formatki przegrody');
    expect(partition.t).toBe(3);
    expect(panelWorldBox(partition.placement, partition)).toEqual({
      min: { x: 798.5, y: 118, z: 3 },
      max: { x: 801.5, y: 2282, z: 535 },
    });
    expect(result.partitionCentres).toEqual([]);
  });

  it('dodaje środkową podporę dopiero powyżej granicznej długości drążka', () => {
    const input = fixtureInput(R1A, []);
    const root = {
      kind: 'cell',
      id: 'rail-cell',
      insert: { kind: 'rail', id: 'r1', systemId: 'drazek-owalny-30x15' },
    } as const;
    const buildWithWidth = (clearWidth: number) =>
      solveInterior({ ...input, root, opening: { ...input.opening, x1: 18 + clearWidth } });
    expect(buildWithWidth(1000).hardware).toHaveLength(2);
    const aboveLimit = buildWithWidth(1004);
    expect(aboveLimit.rails[0]?.from.y).toBe(2226);
    expect(aboveLimit.hardware.at(-1)).toMatchObject({
      itemId: 'podpora-drazka-srodkowa-hettich-41',
      position: { x: 520, y: 2282, z: 279 },
    });
    expect(aboveLimit.hardware).toHaveLength(3);
    expect(
      buildWithWidth(2502)
        .hardware.slice(2)
        .map((f) => f.position.x),
    ).toEqual([852, 1686]);
  });

  it('rozkłada cztery drążki w komorze, zachowując położenie ręcznie ustawionego górnego drążka', () => {
    const input = fixtureInput(R1A, []);
    const root = {
      kind: 'cell',
      id: 'rail-cell',
      insert: {
        kind: 'rail',
        id: 'r1',
        systemId: 'drazek-owalny-30x15',
        arrangement: 'both',
        axisBelowTop: 101,
      },
    } as const;
    const result = solveInterior({
      ...input,
      root,
      opening: { ...input.opening, x1: 968, zRear: 95, zFront: 1300 },
    });
    expect(result.diagnostics).toEqual([]);
    expect(result.linear.map(({ key, length }) => [key, length])).toEqual(
      ['', ':rear', ':lower', ':lower-rear'].map((suffix) => [`${input.prefix}/rail:r1${suffix}`, 947]),
    );
    expect(
      result.rails.map(({ from, row, level, hangingDepth, hangingHeight }) => [
        from.y,
        from.z,
        row,
        level,
        hangingDepth,
        hangingHeight,
      ]),
    ).toEqual([
      [2181, 927.5, 'front', 'upper', 555, 996],
      [2181, 372.5, 'rear', 'upper', 555, 996],
      [1129, 927.5, 'front', 'lower', 555, 996],
      [1129, 372.5, 'rear', 'lower', 555, 996],
    ]);
    for (const {
      key,
      from: { y, z },
    } of result.rails) {
      expect(
        result.hardware.filter(({ assembly }) => assembly.parts.includes(key)).map(({ position }) => position),
      ).toEqual([
        { x: 18, y, z },
        { x: 968, y, z },
      ]);
    }
  });

  it('stosuje odrębne górne podpory dla rzędów i odrzuca zbyt szeroki dolny drążek bez stałej płyty', () => {
    const input = fixtureInput(R1A, []);
    const root = {
      kind: 'cell',
      id: 'rail-cell',
      insert: { kind: 'rail', id: 'r1', systemId: 'drazek-owalny-30x15' },
    } as const;
    const buildWithArrangement = (arrangement: 'frontBack' | 'upperLower' | 'both') =>
      solveInterior({
        ...input,
        root: { ...root, insert: { ...root.insert, arrangement } },
        opening: { ...input.opening, x1: 1182, zRear: 95, zFront: 1300 },
      });
    const rows = buildWithArrangement('frontBack');
    expect(rows.diagnostics).toEqual([]);
    expect(rows.hardware.filter(({ itemId }) => itemId === 'podpora-drazka-srodkowa-hettich-41')).toMatchObject([
      { position: { x: 600, y: 2282, z: 927.5 } },
      { position: { x: 600, y: 2282, z: 372.5 } },
    ]);
    for (const arrangement of ['upperLower', 'both'] as const) {
      const levels = buildWithArrangement(arrangement);
      expect(levels.diagnostics).toMatchObject([
        { key: 'layout.railLowerSupport', severity: 'error', params: { width: 1164, limit: 1000 } },
      ]);
      expect(levels.rails).toEqual([]);
      expect(levels.linear).toEqual([]);
      expect(levels.hardware).toEqual([]);
    }
  });

  it('przelicza nieaktualną kotwicę jako swobodną i wskazuje jej brak', () => {
    const result = solveInterior(fixtureInput(R1A, []));
    expect(result.partitionCentres).toEqual([800]);
    expect(result.diagnostics).toMatchObject([
      { ruleId: 'layout.missingOverlap', severity: 'warning', params: { index: 0 }, targets: { nodes: ['n4'] } },
    ]);
  });

  it('nie generuje wnętrza, jeżeli strefa frontu zajmuje całą dostępną głębokość', () => {
    const result = solveInterior({ ...fixtureInput(R1A, [800]), frontClearance: 647 });
    expect(result.panels).toEqual([]);
    expect(result.nodes).toEqual([]);
    expect(result.diagnostics).toMatchObject([{ ruleId: 'layout.depth' }]);
  });

  it('przypięte przegrody dzielą całą oś, a formatki mieszczą się z tyłu strefy drzwi i się nie przenikają', () => {
    const input = fixtureInput(R1B, []);
    fc.assert(
      fc.property(
        fc.integer({ min: 1300, max: 2700 }),
        fc.integer({ min: 1850, max: 2800 }),
        fc.integer({ min: 500, max: 850 }),
        (width, height, depth) => {
          const opening = { ...input.opening, x1: width - 18, y1: height - 18, zFront: depth };
          const overlapCentres = [width / 3, (2 * width) / 3];
          const result = solveInterior({ ...input, opening, overlapCentres });
          expect(result.diagnostics).toEqual([]);
          expect(result.partitionCentres).toHaveLength(overlapCentres.length);
          for (const [index, centre] of result.partitionCentres.entries()) {
            expect(centre).toBeCloseTo(overlapCentres[index] ?? 0, 8);
          }

          for (const node of result.nodes) {
            if (!node.axis) continue;
            const axis = node.axis;
            const parts = [
              ...result.nodes.filter(({ parentId }) => parentId === node.id),
              ...result.dividers.filter(({ nodeId }) => nodeId === node.id),
            ];
            const used = parts.reduce((sum, { bounds }) => sum + bounds.max[axis] - bounds.min[axis], 0);
            expect(used).toBeCloseTo(node.bounds.max[axis] - node.bounds.min[axis], 6);
          }

          const boxes = result.panels.map((panel) => panelWorldBox(panel.placement, panel));
          for (const [index, box] of boxes.entries()) {
            expect(box.min.z).toBeGreaterThanOrEqual(opening.zRear);
            expect(box.max.z).toBeLessThanOrEqual(depth - input.frontClearance);
            expect(boxes.slice(index + 1).some((other) => boxesInterpenetrate(box, other))).toBe(false);
          }
        },
      ),
    );
  });
});
