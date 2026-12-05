import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import { build } from '@/core/engine/build';
import { decodeProjectJson } from '@/core/model/file';
import type { Dims, FurnitureUnit, Insert, Project } from '@/core/model/schema';
import { parseProject } from '@/core/model/validate';
import { formatBuildDiagnostic, formatMm } from '@/i18n/pl';

function projectFrom(name: string): Project {
  const file = new URL(`../../fixtures/projects/${name}.json`, import.meta.url);
  const result = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!result.ok) throw new Error(`Nie można odczytać wzorca ${name}`);
  return result.project;
}

const r1a = projectFrom('R1a-szafa-przesuwna-2s');
const r1b = projectFrom('R1b-szafa-przesuwna-3s');
const changeUnit = (project: Project, change: (unit: FurnitureUnit) => FurnitureUnit): Project => ({
  ...project,
  units: project.units.map(change),
});
const resize = (project: Project, dims: Partial<Dims>): Project =>
  changeUnit(project, (unit) => ({ ...unit, dims: { ...unit.dims, ...dims } }));

describe('diagnostyka szafy przesuwnej', () => {
  it.each([
    [r1a, 5, 1, 0],
    [r1b, 6, 3, 1],
  ])('wykazuje oczekiwane ostrzeżenia i informacje dla $name', (project, sag, depth, back) => {
    const { diagnostics } = build(project, defaultCatalog);
    expect(diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(diagnostics.filter(({ ruleId }) => ruleId === 'shelf.sag')).toHaveLength(sag);
    const depthNotes = diagnostics.filter(({ ruleId }) => ruleId === 'hanging.depth');
    expect(depthNotes).toHaveLength(depth);
    expect(depthNotes.every(({ severity, params }) => severity === 'info' && params.depth === 552)).toBe(true);
    expect(diagnostics.filter(({ ruleId }) => ruleId === 'back.split')).toHaveLength(back);
    const uncertain = diagnostics.filter(({ ruleId }) => ruleId === 'catalog.unverified');
    expect(uncertain.map(({ params }) => params.id).sort()).toEqual([
      'drazek-owalny-30x15',
      'gemini-18-zestaw',
      'gwozdz-1.2x16',
      'hdf-3-bialy',
      'hurtownia-ogolna',
      'katownik-meblowy',
      'konfirmat-7x50',
      'mocowanie-scienne-2-katowniki',
      'sevroll-gemini-18',
      'system-32-podporki-d5',
      'zaslepka-konfirmatu-biala',
    ]);
  });

  it('odróżnia małą głębokość wnętrza od informacji ergonomicznej i rozpoznaje brak miejsca pod drążkiem', () => {
    const { diagnostics } = build(resize(r1a, { w: 1000, h: 1400, d: 600 }), defaultCatalog);
    expect(diagnostics).toContainEqual(
      expect.objectContaining({ ruleId: 'hanging.depth', severity: 'warning', params: { depth: 502, minimum: 550 } }),
    );
    expect(diagnostics).toContainEqual(expect.objectContaining({ ruleId: 'rail.clearance', severity: 'warning' }));
    expect(diagnostics.some(({ ruleId }) => ruleId === 'shelf.sag')).toBe(false);
    const deep = build(resize(r1a, { d: 700 }), defaultCatalog);
    expect(deep.diagnostics.some(({ ruleId }) => ruleId === 'hanging.depth')).toBe(false);
  });

  it('podaje brakujące wymiary dla dwóch rzędów i poziomów po odjęciu obu stref drzwi', () => {
    const project = structuredClone(r1a);
    const unit = project.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    const front = unit?.fronts[0];
    if (!unit || !tier || front?.kind !== 'sliding') throw new Error('Brak korpusu wzorca R1a');
    project.room = {};
    unit.dims = { w: 950, h: 2300, d: 1180 };
    unit.construction.back = { kind: 'none' };
    unit.fronts.push({ ...front, id: `n${project.nextId++}`, side: 'rear' });
    const insert: Extract<Insert, { kind: 'rail' }> = {
      kind: 'rail',
      id: `n${project.nextId++}`,
      systemId: 'drazek-owalny-30x15',
      arrangement: 'both',
      garmentHeight: 1030,
    };
    tier.interior = { id: tier.interior.id, kind: 'cell', insert };
    const groupWarnings = () =>
      build(project, defaultCatalog).diagnostics.filter(({ key }) =>
        ['hanging.depthRows', 'rail.clearanceLevels'].includes(key),
      );
    const warnings = groupWarnings();
    expect(warnings).toHaveLength(2);
    const depth = warnings.find(({ key }) => key === 'hanging.depthRows');
    expect(depth).toMatchObject({
      targets: { nodes: [tier.interior.id] },
      params: { depth: 990, perRow: 495, minimum: 550, required: 1100, shortfall: 110 },
    });
    expect(warnings.find(({ key }) => key === 'rail.clearanceLevels')).toMatchObject({
      targets: { nodes: [tier.interior.id] },
      params: { height: 1026, minimum: 1030, total: 2164, required: 2172 },
    });
    if (!depth) throw new Error('Brak ostrzeżenia o głębokości');
    expect(formatBuildDiagnostic(depth.key, depth.params)).toContain(`pogłęb szafę o co najmniej ${formatMm(110)}`);

    insert.garmentDepth = 495;
    insert.garmentHeight = 1026;
    expect(groupWarnings()).toEqual([]);
  });

  it('wymaga pełnego przekroju drążka na przegrodzie nawet wtedy, gdy sama oś już się mieści', () => {
    const project = structuredClone(r1a);
    const unit = project.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    const front = unit?.fronts[0];
    if (!unit || !tier || front?.kind !== 'sliding') throw new Error('Brak korpusu wzorca R1a');
    project.room = { ceilingH: 3000 };
    unit.dims = { w: 950, h: 2300, d: 1300 };
    unit.construction.back = { kind: 'none' };
    unit.construction.twoSidedMounting = 'Usztywnienie i zamocowanie zgodne z uzgodnieniem wykonawcy.';
    unit.fronts.push({ ...front, id: `n${project.nextId++}`, side: 'rear' });
    const railCellId = `n${project.nextId++}`;
    const divider = { id: `n${project.nextId++}`, kind: 'partition' as const, setback: 277 };
    tier.interior = {
      id: tier.interior.id,
      kind: 'split',
      axis: 'x',
      sizes: [{ flex: 1 }, { flex: 1 }],
      dividers: [divider],
      children: [
        {
          id: railCellId,
          kind: 'cell',
          insert: {
            kind: 'rail',
            id: `n${project.nextId++}`,
            systemId: 'drazek-owalny-30x15',
            arrangement: 'frontBack',
          },
        },
        { id: `n${project.nextId++}`, kind: 'cell' },
      ],
    };

    const tight = build(project, defaultCatalog);
    const rails = tight.interiors.flatMap(({ rails }) => rails);
    const frontRail = rails.find(({ row }) => row === 'front');
    const rearRail = rails.find(({ row }) => row === 'rear');
    expect(frontRail?.from.z).toBe(927.5);
    expect(tight.diagnostics.filter(({ key }) => key === 'layout.railSupportEdge')).toMatchObject([
      {
        severity: 'error',
        params: { width: 15, height: 30 },
        targets: { nodes: [railCellId], parts: [frontRail?.key] },
      },
    ]);
    expect(tight.hardware.filter(({ assembly }) => assembly.parts[0] === rearRail?.key)).toHaveLength(2);
    expect(tight.assemblyPlan.blockers).toHaveLength(1);

    divider.setback = 270;
    const fitted = build(project, defaultCatalog);
    expect(fitted.diagnostics.some(({ key }) => key === 'layout.railSupportEdge')).toBe(false);
    expect(
      fitted.hardware
        .filter(({ assembly }) => assembly.parts[0] === frontRail?.key)
        .map(({ assembly }) => assembly.parts[1]),
    ).toContain(fitted.panels.find(({ role }) => role === 'partition')?.key);
    expect(fitted.assemblyPlan.blockers).toEqual([]);
  });

  it.each([
    [0, [975, 325]],
    [1, [903.75, 301.25]],
    [2, [927.5, 372.5]],
  ] as const)('wiąże podpory środkowe obu rzędów z wieńcem przy %i zestawach drzwi', (doors, centres) => {
    const project = structuredClone(r1a);
    const unit = project.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    const front = unit?.fronts[0];
    if (!unit || !tier || front?.kind !== 'sliding') throw new Error('Brak korpusu wzorca R1a');
    unit.dims = { w: 1200, h: 2300, d: 1300 };
    unit.construction.back = { kind: 'none' };
    unit.fronts = doors === 0 ? [] : [front];
    if (doors === 2) unit.fronts.push({ ...front, id: `n${project.nextId++}`, side: 'rear' });
    tier.interior = {
      id: tier.interior.id,
      kind: 'cell',
      insert: {
        kind: 'rail',
        id: `n${project.nextId++}`,
        systemId: 'drazek-owalny-30x15',
        arrangement: 'frontBack',
      },
    };

    const result = build(project, defaultCatalog);
    const top = result.panels.find(({ role }) => role === 'top');
    const supports = result.hardware.filter(({ itemId }) => itemId === 'podpora-drazka-srodkowa-hettich-41');
    expect(supports.map(({ position, assembly }) => [position.z, assembly.parts[1]])).toEqual(
      centres.map((z) => [z, top?.key]),
    );
    expect(result.diagnostics.some(({ key }) => key === 'layout.railCeiling')).toBe(false);
  });

  it('proponuje rzeczywistą wysokość umożliwiającą postawienie szafy', () => {
    const project = { ...r1a, room: { ceilingH: 2350 } };
    const note = build(project, defaultCatalog).diagnostics.find(({ ruleId }) => ruleId === 'standUp');
    const command = note?.fixes?.[0]?.commands[0];
    if (!command) throw new Error('Brak poprawki wysokości');
    const adjusted = applyCommand(project, command);
    if (!adjusted.ok) throw new Error('Nie można wykonać poprawki wysokości');
    expect(build(adjusted.project, defaultCatalog).diagnostics.some(({ ruleId }) => ruleId === 'standUp')).toBe(false);
  });

  it('synchronizuje przegrody z zakładkami, zachowując istniejące wyposażenie', () => {
    const project = changeUnit(r1a, (unit) => ({
      ...unit,
      fronts: unit.fronts.map((front) => (front.kind === 'sliding' ? { ...front, leafCount: 3 } : front)),
    }));
    const result = build(project, defaultCatalog);
    const note = result.diagnostics.find(({ ruleId }) => ruleId === 'partition.underOverlap');
    const command = note?.fixes?.[0]?.commands[0];
    if (!command) throw new Error('Brak poprawki przegród');
    const adjusted = applyCommand(project, command);
    if (!adjusted.ok) throw new Error('Nie można wykonać poprawki przegród');
    expect(parseProject(adjusted.project).ok).toBe(true);
    const updated = build(adjusted.project, defaultCatalog);
    expect(updated.diagnostics.some(({ ruleId }) => ruleId === 'partition.underOverlap')).toBe(false);
    expect(updated.interiors[0]?.rails).toHaveLength(1);
    expect(updated.interiors[0]?.dividers.filter(({ kind }) => kind === 'partition')).toHaveLength(2);
  });

  it('sprawdza arkusz, minimalne wymiary, masę skrzydła i wyłączone mocowanie do ściany', () => {
    const unitWithoutFixings = changeUnit(r1a, (unit) => ({
      ...unit,
      construction: { ...unit.construction, wallFixing: false },
    }));
    const profile = { ...r1a.cuttingService, sheet: { l: 2000, w: 1250 }, minPart: { long: 240, short: 110 } };
    const heavyBoard = {
      ...defaultCatalog,
      board(id: string) {
        const found = defaultCatalog.board(id);
        return found?.kind === 'chipboard' ? { ...found, kgM2: 60 } : found;
      },
    };
    const { diagnostics } = build({ ...unitWithoutFixings, cuttingService: profile }, heavyBoard);
    for (const ruleId of ['part.sheetFit', 'part.minSize', 'sliding.leafWeight', 'wallFixing']) {
      expect(diagnostics).toContainEqual(expect.objectContaining({ ruleId }));
    }
  });
});
