import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import { build } from '@/core/engine/build';
import { decodeProjectJson } from '@/core/model/file';
import type { Dims, FurnitureUnit, Project } from '@/core/model/schema';
import { parseProject } from '@/core/model/validate';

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
