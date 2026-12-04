import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { createPanel } from '../parts/panel';
import type { CarcassModule } from '../types';
import { joinModules } from './moduleConnectors';

function contact(t: number) {
  const modules: CarcassModule[] = [0, 1].map((i) => ({
    unitId: 'u',
    bodyId: `b${i}`,
    tierId: `t${i}`,
    bodyIndex: i,
    tierIndex: 0,
    partPrefix: `u/b${i}.t${i}`,
    bounds: { min: { x: 400 * i, y: 0, z: 0 }, max: { x: 400 * (i + 1), y: 600, z: 500 } },
  }));
  const base = { l: 600, w: 500, t, boardId: 'test' };
  const panels = [
    createPanel({ ...base, key: 'u/b0.t0/side:R', role: 'sideRight', min: { x: 400 - t, y: 0, z: 0 } }),
    createPanel({ ...base, key: 'u/b1.t1/side:L', role: 'sideLeft', min: { x: 400, y: 0, z: 0 } }),
  ];
  return { modules, panels };
}

// Hettich, Technika i Zastosowanie, str. 1295: https://catalog.hettich.com/General/TuI/pl_PL/catalogs/TuI_pl_PL/pdf/save/bk_1301.pdf
it.each([
  [14, 'hettich-vhs-27-32'],
  [18, 'hettich-vhs-27-32'],
  [19, 'hettich-vhs-32-35'],
  [22, 'hettich-vhs-32-35'],
] as const)('dobiera rzeczywisty zakres tulei dla dwóch płyt po %s mm', (t, itemId) => {
  const { modules, panels } = contact(t);
  const result = joinModules(modules, panels, defaultCatalog);
  expect(result.diagnostics).toEqual([]);
  expect(result.hardware.map((h) => h.itemId)).toEqual(Array(4).fill(itemId));
  for (const p of result.panels) {
    expect(p.machining).toHaveLength(4);
    expect(p.machining.every((h) => h.dia === 5 && h.face === 'A' && h.depth === 'through')).toBe(true);
  }
});

it.each([13, 23])('wskazuje zbyt krótką lub zbyt długą tuleję dla ścian %s mm', (t) => {
  const { modules, panels } = contact(t);
  const result = joinModules(modules, panels, defaultCatalog);
  expect(result.diagnostics).toMatchObject([{ key: 'module.grip', params: { thick: 2 * t } }]);
  expect(result.hardware).toHaveLength(0);
  expect(result.panels).toEqual(panels);
});

it('odrzuca cały styk, gdy jedna jego ćwiartka nie daje dostępu narzędziu', () => {
  const { modules, panels } = contact(18);
  const obstructed = [
    ...panels,
    createPanel({
      key: 'u/b1.t1/partition',
      role: 'partition',
      l: 300,
      w: 500,
      t: 18,
      boardId: 'test',
      min: { x: 441, y: 300, z: 0 },
    }),
  ];
  const result = joinModules(modules, obstructed, defaultCatalog);
  expect(result.diagnostics).toMatchObject([{ key: 'module.fit' }]);
  expect(result.hardware).toHaveLength(0);
  expect(result.panels).toEqual(obstructed);
});
