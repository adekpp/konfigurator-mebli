import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import type { Panel } from '@/core/engine/types';
import { faceTowards, panelWorldBox } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate } from '@/core/geometry/vec';
import { decodeProjectJson } from '@/core/model/file';
import type { Project } from '@/core/model/schema';

function fixture(name: string): Project {
  const file = new URL(`../../fixtures/projects/${name}.json`, import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error(`Nie można odczytać wzorca ${name}`);
  return decoded.project;
}

const r1a = fixture('R1a-szafa-przesuwna-2s');
const r1b = fixture('R1b-szafa-przesuwna-3s');

const carcassRoles = new Set<Panel['role']>([
  'sideLeft',
  'sideRight',
  'top',
  'bottom',
  'plinthFront',
  'plinthRear',
  'back',
]);

function carcassPanels(panels: readonly Panel[]): Panel[] {
  return panels.filter((panel) => carcassRoles.has(panel.role));
}

function extents(panels: readonly Panel[]) {
  return carcassPanels(panels).map(({ key, l, w, t, placement }) => [
    key,
    l,
    w,
    t,
    panelWorldBox(placement, { l, w, t }).min,
  ]);
}

describe('korpus szafy przesuwnej', () => {
  // Ręczne wymiary gotowe i położenia: docs/fixtures/R1a.md oraz R1b.md, §2, §5 i §6.
  it('buduje siedem formatek R1a', () => {
    const result = build(r1a, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(extents(result.panels)).toEqual([
      ['n1/n2.n3/side:L', 2300, 647, 18, { x: 0, y: 0, z: 3 }],
      ['n1/n2.n3/side:R', 2300, 647, 18, { x: 1582, y: 0, z: 3 }],
      ['n1/n2.n3/top', 1564, 647, 18, { x: 18, y: 2282, z: 3 }],
      ['n1/n2.n3/bottom', 1564, 647, 18, { x: 18, y: 100, z: 3 }],
      ['n1/n2.n3/plinth:front', 1564, 100, 18, { x: 18, y: 0, z: 632 }],
      ['n1/n2.n3/plinth:rear', 1564, 100, 18, { x: 18, y: 0, z: 3 }],
      ['n1/n2.n3/back', 2196, 1596, 3, { x: 2, y: 102, z: 0 }],
    ]);
  });

  it('dzieli plecy R1b na pierwszej z dwóch jednakowo bliskich przegród', () => {
    const result = build(r1b, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(extents(result.panels)).toEqual([
      ['n1/n2.n3/side:L', 2300, 647, 18, { x: 0, y: 0, z: 3 }],
      ['n1/n2.n3/side:R', 2300, 647, 18, { x: 2382, y: 0, z: 3 }],
      ['n1/n2.n3/top', 2364, 647, 18, { x: 18, y: 2282, z: 3 }],
      ['n1/n2.n3/bottom', 2364, 647, 18, { x: 18, y: 100, z: 3 }],
      ['n1/n2.n3/plinth:front', 2364, 100, 18, { x: 18, y: 0, z: 632 }],
      ['n1/n2.n3/plinth:rear', 2364, 100, 18, { x: 18, y: 0, z: 3 }],
      ['n1/n2.n3/back:1', 2196, 806, 3, { x: 2, y: 102, z: 0 }],
      ['n1/n2.n3/back:2', 2196, 1587, 3, { x: 810.5, y: 102, z: 0 }],
    ]);
  });

  it('ustawia lico A boków i wieńców do wnętrza, a D1 do przodu', () => {
    const { panels } = build(r1a, defaultCatalog);
    for (const [role, inward] of [
      ['sideLeft', '+x'],
      ['sideRight', '-x'],
      ['top', '-y'],
      ['bottom', '+y'],
    ] as const) {
      const panel = panels.find((p) => p.role === role);
      if (!panel) throw new Error(`Brak formatki ${role}`);
      expect(faceTowards(panel.placement.axes, inward)).toBe('A');
      expect(faceTowards(panel.placement.axes, '+z')).toBe('D1');
    }
  });

  it('używa grubości rzeczywistej oraz dokładności hurtowni', () => {
    const board = (id: string) => {
      const found = defaultCatalog.board(id);
      return found?.kind === 'chipboard' ? { ...found, tAct: 18.2 } : found;
    };
    const catalog = { ...defaultCatalog, board };
    const project = { ...r1a, cuttingService: { ...r1a.cuttingService, precision: 0.1 as const } };
    const result = build(project, catalog);
    expect(result.panels.find((p) => p.role === 'sideLeft')?.t).toBe(18.2);
    expect(result.panels.find((p) => p.role === 'top')?.l).toBe(1563.6);
  });

  it('wznawia obliczenia tylko po zmianie istotnych danych bryły', () => {
    const catalog = { ...defaultCatalog, deriveSlidingSystem: vi.fn(defaultCatalog.deriveSlidingSystem) };
    const first = build(r1a, catalog);
    const lookups = catalog.deriveSlidingSystem.mock.calls.length;
    expect(lookups).toBeGreaterThan(0);
    expect(build({ ...r1a, name: 'Inna nazwa' }, catalog)).toEqual(first);
    expect(catalog.deriveSlidingSystem).toHaveBeenCalledTimes(lookups);
    const units = r1a.units.map((unit) => ({ ...unit, dims: { ...unit.dims, w: 1700 } }));
    expect(build({ ...r1a, units }, catalog).panels.find((p) => p.role === 'top')?.l).toBe(1664);
    expect(catalog.deriveSlidingSystem.mock.calls.length).toBeGreaterThan(lookups);
  });

  it('zachowuje korpus i zgłasza brak przegrody, gdy plecy wymagają podziału', () => {
    const units = r1b.units.map((unit) => ({
      ...unit,
      bodies: unit.bodies.map((body) => ({
        ...body,
        tiers: body.tiers.map((tier) => ({ ...tier, interior: { id: tier.interior.id, kind: 'cell' as const } })),
      })),
    }));
    const result = build({ ...r1b, units }, defaultCatalog);
    expect(carcassPanels(result.panels)).toHaveLength(6);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ ruleId: 'back.partition', severity: 'error' }));
  });

  it('na pełnym zakresie typowych wymiarów jest deterministyczny i nie tworzy przenikających formatek', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 600, max: 2050 }),
        fc.integer({ min: 1600, max: 2700 }),
        fc.integer({ min: 250, max: 750 }),
        fc.constantFrom(16, 18, 18.2, 18.6, 25),
        fc.constantFrom(1 as const, 0.5 as const, 0.1 as const),
        (w, h, d, tAct, precision) => {
          const units = r1a.units.map((unit) => ({ ...unit, dims: { w, h, d } }));
          const project = { ...r1a, units, cuttingService: { ...r1a.cuttingService, precision } };
          const catalog = {
            ...defaultCatalog,
            board(id: string) {
              const found = defaultCatalog.board(id);
              return found?.kind === 'chipboard' ? { ...found, tAct } : found;
            },
          };
          const result = build(project, catalog);
          expect(result.diagnostics.filter(({ ruleId }) => ruleId.startsWith('carcass.'))).toHaveLength(0);
          expect(result).toEqual(build(structuredClone(project), catalog));
          const boxes = carcassPanels(result.panels).map((panel) => panelWorldBox(panel.placement, panel));
          boxes.forEach((box, index) => {
            expect(boxes.slice(index + 1).some((other) => boxesInterpenetrate(box, other))).toBe(false);
          });
        },
      ),
    );
  });
});
