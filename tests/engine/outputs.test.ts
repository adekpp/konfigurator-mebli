import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { defaultCatalog, loadCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { solveInterior } from '@/core/engine/layout/solve';
import type { Hole, Panel } from '@/core/engine/types';
import { decodeProjectJson } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import { buildOutputs, cutDimensions } from '@/core/outputs';

const ABS = 'abs-22x0.8-bialy';
const CONFIRMAT = 'wkret-konfirmat-7x50';
const SCREW = 'wkret-3.5x16';

function fixture(file: string): Project {
  const decoded = decodeProjectJson(readFileSync(new URL(`../../fixtures/projects/${file}`, import.meta.url), 'utf8'));
  if (!decoded.ok) throw new Error('Nie można odczytać wzorca.');
  return decoded.project;
}

const r1a = fixture('R1a-szafa-przesuwna-2s.json');
const r1b = fixture('R1b-szafa-przesuwna-3s.json');

function fixtureParts(project: Project) {
  const design = build(project, defaultCatalog);
  const unit = project.units[0];
  const body = unit?.bodies[0];
  const tier = body?.tiers[0];
  const doors = design.sliding[0];
  if (!unit || !body || !tier || !doors) throw new Error('Wzorzec musi zawierać wnętrze i drzwi.');
  const interior = solveInterior({
    prefix: `${unit.id}/${body.id}.${tier.id}`,
    unit,
    root: tier.interior,
    opening: doors.opening,
    catalog: defaultCatalog,
    precision: project.cuttingService.precision,
    frontClearance: doors.frontClearance,
    overlapCentres: doors.overlapCentres,
  });
  const panels = new Map([...design.panels, ...interior.panels].map((panel) => [panel.key, panel]));
  const linear = new Map([...design.linear, ...interior.linear].map((part) => [part.key, part]));
  return { panels: [...panels.values()], linear: [...linear.values()], hardware: design.hardware };
}

function fixtureEdgeBands(panel: Panel): Panel {
  switch (panel.role) {
    case 'sideLeft':
      return { ...panel, edges: { D1: ABS, S1: ABS } };
    case 'sideRight':
      return { ...panel, edges: { D1: ABS, S2: ABS } };
    case 'top':
    case 'bottom':
    case 'partition':
    case 'fixedShelf':
    case 'adjShelf':
      return { ...panel, edges: { D1: ABS } };
    default:
      return panel;
  }
}

function oppositeSides(): [Panel, Panel] {
  const { panels } = build(r1a, defaultCatalog);
  const left = panels.find(({ role }) => role === 'sideLeft');
  const right = panels.find(({ role }) => role === 'sideRight');
  if (!left || !right) throw new Error('Brakuje boków wzorca.');
  return [fixtureEdgeBands(left), fixtureEdgeBands(right)];
}

describe('lista formatek i etykiety (#22)', () => {
  it.each([
    { project: r1a, width: 1564, fixed: ['SZ1-K1-PS1'], backs: [1596], stock: 1700, edgeMm: 15403, source: 'R1a' },
    {
      project: r1b,
      width: 2364,
      fixed: ['SZ1-K1-PS1', 'SZ1-K3-PS1'],
      backs: [806, 1587],
      stock: 3000,
      edgeMm: 19978,
      source: 'R1b',
    },
  ])(
    'odtwarza listę formatek i długości katalogowe $source z docs/fixtures',
    ({ project, width, fixed, backs, stock, edgeMm }) => {
      const parts = fixtureParts(project);
      const panels = parts.panels.map(fixtureEdgeBands);
      const output = buildOutputs(project, defaultCatalog, { ...parts, panels });
      expect(output.cutList).toHaveLength(backs.length === 1 ? 8 : 9);
      expect(output.cutList.reduce((sum, row) => sum + row.qty, 0)).toBe(panels.length);
      expect(output.cutList[0]).toMatchObject({
        labels: ['SZ1-BL', 'SZ1-BP'],
        lp: 1,
        unit: 'SZ1',
        l: 2300,
        w: 647,
        tNom: 18,
        t: 18,
        cutL: 2299.2,
        cutW: 646.2,
        D1: ABS,
        D2: null,
        S1: ABS,
        S2: null,
        grain: false,
        qty: 2,
      });
      expect(output.cutList[1]).toMatchObject({ labels: ['SZ1-WG', 'SZ1-WD'], cutL: width, cutW: 646.2 });
      expect(output.cutList.find((row) => row.labels[0] === 'SZ1-K1-PS1')?.labels).toEqual(fixed);
      expect(output.cutList.filter((row) => row.name === 'Plecy').map(({ l, w }) => [l, w])).toEqual(
        backs.map((w) => [2196, w]),
      );
      expect(output.cutList.find((row) => row.labels[0] === 'SZ1-SK1-WP')?.notes).toBe('wymiar krytyczny ±0,5');
      expect(output.bom.edgeBands).toMatchObject([{ itemId: ABS, totalLengthMm: edgeMm, metres: edgeMm / 1000 }]);
      expect(output.bom.linear.find(({ itemId }) => itemId === 'gemini-18-tor-gorny')).toMatchObject({
        totalLengthMm: width,
        stock: [{ length: stock, qty: 1, purchaseQty: 1 }],
        cuts: [{ label: 'SZ1-TG', length: width, stockLength: stock }],
      });
      const leaves = backs.length === 1 ? 2 : 3;
      expect(output.bom.hardware.find(({ itemId }) => itemId === SCREW)?.qty).toBe(leaves === 2 ? 14 : 20);
      expect(output.bom.hardware.find(({ itemId }) => itemId === 'gemini-18-zestaw')).toMatchObject({
        qty: leaves,
        unit: 'kpl',
        verified: false,
      });
      const handles = output.bom.linear.find(({ itemId }) => itemId === 'gemini-18-uchwyt-linia');
      expect(handles?.stock).toEqual([{ length: 2700, qty: 2 * leaves, purchaseQty: 2 * leaves }]);
      expect(handles?.cuts.map(({ length, stockLength }) => [length, stockLength])).toEqual(
        Array.from({ length: 2 * leaves }, () => [2122, 2700]),
      );
      expect(handles?.cuts.map(({ label }) => label)).toContain('SZ1-SK1-PRF:L');
    },
  );

  it('grupuje odwracalne boki z obróbkami DIY i zachowuje ich osobne karty wierceń', () => {
    const [left, right] = oppositeSides();
    const hole: Hole = {
      kind: 'hole',
      face: 'A',
      x: 100,
      y: 37,
      z: 18,
      dia: 5,
      depth: 12,
      purpose: 'podpórka',
      by: 'diy',
    };
    const output = buildOutputs(r1a, defaultCatalog, {
      panels: [
        { ...left, machining: [hole] },
        { ...right, machining: [] },
      ],
      hardware: [],
      linear: [],
    });
    expect(output.cutList).toMatchObject([{ qty: 2, serviceOps: [] }]);
    expect(output.machining).toEqual([
      { partKey: left.key, label: 'SZ1-BL', operations: [hole] },
      { partKey: right.key, label: 'SZ1-BP', operations: [] },
    ]);
  });

  it('nie odwraca płyt, jeśli lica albo słoje mogą się różnić lub hurtownia wykonuje obróbki', () => {
    const [left, right] = oppositeSides();
    const sides = [left, right];
    const boards = defaultCatalog.data.boards;
    for (const data of [{ interchangeableFaces: false }, { grain: true }]) {
      const catalog = loadCatalog({
        ...defaultCatalog.data,
        boards: boards.map((board) => (board.id === left.boardId ? { ...board, ...data } : board)),
      });
      expect(buildOutputs(r1a, catalog, { panels: sides, hardware: [], linear: [] }).cutList).toHaveLength(2);
    }

    const hole: Hole = {
      kind: 'hole',
      face: 'A',
      x: 100,
      y: 37,
      z: 18,
      dia: 5,
      depth: 12,
      purpose: 'podpórka',
      by: 'service',
    };
    const output = buildOutputs(r1a, defaultCatalog, {
      panels: sides.map((panel) => ({ ...panel, machining: [hole] })),
      hardware: [],
      linear: [],
    });
    expect(output.cutList).toMatchObject([
      { qty: 1, serviceOps: [hole] },
      { qty: 1, serviceOps: [hole] },
    ]);
    expect(cutDimensions({ ...left, edges: { D1: 'nieznane-obrzeze' } }, defaultCatalog)).toBeUndefined();
  });

  it('zachowuje PartKey przy zmianach wymiaru i płyty', () => {
    const { boards } = defaultCatalog.data;
    const source = boards[0];
    const unit = r1a.units[0];
    if (!source || !unit) throw new Error('Brakuje płyty lub korpusu wzorca.');
    const board = { ...source, id: 'plyta-testowa', tAct: 18.3 };
    const catalog = loadCatalog({ ...defaultCatalog.data, boards: [...boards, board] });
    const panelKeys = build(r1a, catalog).panels.map(({ key }) => key);
    fc.assert(
      fc.property(fc.integer({ min: 1550, max: 1800 }), (w) => {
        const project: Project = {
          ...r1a,
          units: [{ ...unit, dims: { ...unit.dims, w }, materials: { ...unit.materials, carcass: board.id } }],
        };
        expect(build(project, catalog).panels.map(({ key }) => key)).toEqual(panelKeys);
      }),
    );
  });
});

describe('zapotrzebowanie na okucia (#22)', () => {
  it('każde rozmieszczenie zwiększa zużycie o jeden, a zakup zaokrągla do pełnych opakowań', () => {
    const catalog = loadCatalog({
      ...defaultCatalog.data,
      hardware: defaultCatalog.data.hardware.map((item) => (item.id === CONFIRMAT ? { ...item, pack: 12 } : item)),
    });
    const position = { x: 0, y: 0, z: 0 };
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100 }), fc.nat(30), (qty, screws) => {
        const hardware = [
          ...Array.from({ length: qty }, () => ({ itemId: CONFIRMAT, position })),
          ...Array.from({ length: screws }, () => ({ itemId: SCREW, position })),
        ];
        const { bom } = buildOutputs(r1a, catalog, { hardware, panels: [], linear: [] });
        expect(bom.hardware.reduce((total, row) => total + row.qty, 0)).toBe(hardware.length);
        expect(bom.hardware.find((row) => row.itemId === CONFIRMAT)).toMatchObject({
          qty,
          packSize: 12,
          packages: Math.ceil(qty / 12),
          purchaseQty: Math.ceil(qty / 12) * 12,
        });
      }),
    );
  });
});
