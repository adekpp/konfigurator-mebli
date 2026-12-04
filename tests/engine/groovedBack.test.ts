import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { canDrill } from '@/core/engine/joints/holes';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate } from '@/core/geometry/vec';
import { decodeProjectJson } from '@/core/model/file';
import { cutListTables } from '@/core/outputs/exporters/cutListTables';
import { drillingDocuments } from '@/drawings/drilling';
import { buildSceneModel } from '@/render/scene/buildSceneModel';

function projectFor(file: string) {
  const decoded = decodeProjectJson(
    readFileSync(new URL(`../../fixtures/projects/${file}.json`, import.meta.url), 'utf8'),
  );
  if (!decoded.ok) throw Error('Błąd wzorca.');
  const project = decoded.project;
  for (const unit of project.units) unit.construction.back = { kind: 'groove' };
  return project;
}
it('R1a ma HDF 2174 × 1574, cztery wpusty i pełną głębokość boków', () => {
  const proj = projectFor('R1a-szafa-przesuwna-2s');
  const result = build(proj, defaultCatalog);
  expect(result.assemblyPlan.blockers).toEqual([]);
  const back = result.panels.find((p) => p.role === 'back');
  if (!back) throw Error('Brak pleców R1a.');
  expect([back.l, back.w]).toEqual([2174, 1574]);
  const box = panelWorldBox(back.placement, back);
  expect(box.min).toEqual({ x: 13, y: 113, z: 10.5 });
  const supports = result.panels.filter((p) => p.grooves?.length);
  expect(supports).toHaveLength(4);
  expect(supports.every((p) => p.w === 650 && p.grooves?.[0]?.face === 'A')).toBe(true);
  expect(result.bom.hardware.some((h) => h.itemId.startsWith('gwozdz-'))).toBe(false);
  const scene = buildSceneModel(result, defaultCatalog);
  for (const support of supports) {
    const solids = scene.panels.filter((p) => p.partKey === support.key);
    expect(solids).toHaveLength(3);
    for (const solid of solids) {
      // Każdy pryzmat ma osie formatki, a początek współrzędnych jest w środku pryzmatu.
      const size = { l: solid.size.x, w: solid.size.y, t: solid.size.z };
      const origin = toWorld(
        { origin: solid.centre, axes: solid.axes },
        { x: -size.l / 2, y: -size.w / 2, z: -size.t / 2 },
      );
      expect(boxesInterpenetrate(panelWorldBox({ origin, axes: solid.axes }, size), box)).toBe(false);
    }
  }
  expect(result.interiors[0]?.nodes[0]?.bounds.min.z).toBe(14);
  const steps = result.assemblyPlan.steps;
  const inserted = steps.findIndex((s) => s.titleKey === 'assembly.groovedBack');
  const right = steps.findIndex((s) => s.parts.some((p) => p.state === 'new' && p.key.endsWith('/side:R')));
  expect(inserted).toBeGreaterThan(0);
  expect(right).toBeGreaterThan(inserted);
  expect(steps.some((s) => s.titleKey === 'assembly.nailBack')).toBe(false);
});
it('dzielone plecy R1b mają osobne gniazda A i B w pełnej przegrodzie i są wsuwane w kolejności', () => {
  const result = build(projectFor('R1b-szafa-przesuwna-3s'), defaultCatalog);
  expect(result.assemblyPlan.blockers).toEqual([]);
  const backs = result.panels.filter((p) => p.role === 'back');
  expect(backs).toHaveLength(2);
  const partition = result.panels.find((p) => p.role === 'partition' && p.grooves?.length === 2);
  const [left, right] = backs;
  if (!partition || !left || !right) throw Error('Brak podparcia dwóch części.');
  expect(partition.grooves?.map((g) => g.face)).toEqual(['A', 'B']);
  const middle = panelWorldBox(partition.placement, partition);
  expect(middle.min.z).toBe(0);
  expect(panelWorldBox(left.placement, left).max.x - middle.min.x).toBeGreaterThan(4);
  expect(middle.max.x - panelWorldBox(right.placement, right).min.x).toBeGreaterThan(4);
  const order = result.assemblyPlan.steps.flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => p.key));
  expect(order.indexOf(left.key)).toBeLessThan(order.indexOf(partition.key));
  expect(order.indexOf(partition.key)).toBeLessThan(order.indexOf(right.key));
});
it('zmiana wykonawcy obróbki trafia do zamówienia, karty i planu bez powielania ilości', () => {
  const proj = projectFor('R1a-szafa-przesuwna-2s');
  const diy = build(proj, defaultCatalog);
  expect(diy.cutList.filter((r) => r.notes.includes('Do wykonania po odbiorze')).reduce((n, r) => n + r.qty, 0)).toBe(
    4,
  );
  proj.cuttingService.services.groove = true;
  const ordered = build(proj, defaultCatalog);
  const table = cutListTables({
    rows: ordered.cutList,
    catalog: defaultCatalog,
    profile: proj.cuttingService,
    projectName: 'Wpust',
    exportedAt: '2026-12-04',
  });
  expect(
    table
      .flatMap((t) => t.rows)
      .filter((row) => String(row[17]).includes('bliższa ścianka 10 mm od D2'))
      .reduce((n, row) => n + Number(row[8]), 0),
  ).toBe(4);
  expect(
    ordered.assemblyPlan.steps
      .filter((s) => s.titleKey === 'assembly.backGrooves')
      .every((s) => !s.tools.includes('router')),
  ).toBe(true);
  expect(drillingDocuments(ordered, defaultCatalog).cards.filter((c) => c.grooves?.[0]?.by === 'service')).toHaveLength(
    4,
  );
  const side = ordered.panels.find((p) => p.role === 'sideLeft');
  if (!side) throw Error('Brak lewego boku.');
  expect(
    canDrill(
      side,
      { kind: 'hole', face: 'A', x: 200, y: 638, z: 18, dia: 5, depth: 9, purpose: 'test', by: 'diy' },
      [],
    ),
  ).toBe(false);
});
it('odrzuca za ciasny rowek i szerokie plecy bez podpartego styku', () => {
  const project = projectFor('R1a-szafa-przesuwna-2s');
  const unit = project.units[0];
  const tier = unit?.bodies[0]?.tiers[0];
  if (!unit || !tier) throw Error('Brak korpusu.');
  unit.construction.back = { kind: 'groove', groove: { w: 3, d: 6, inset: 10 } };
  expect(build(project, defaultCatalog).assemblyPlan.blockers[0]?.diagnosticKeys).toContain('back.grooveFit');
  unit.construction.back = { kind: 'groove' };
  unit.dims.w = 2400;
  tier.interior = { kind: 'cell', id: 'n999' };
  expect(build(project, defaultCatalog).assemblyPlan.blockers[0]?.diagnosticKeys).toContain('back.partition');
});
it('każda nadstawka R2 ma osobny komplet rowków z lokalnym początkiem', () => {
  const result = build(projectFor('R2-bryly-z-szufladami'), defaultCatalog);
  expect(result.assemblyPlan.blockers).toEqual([]);
  expect(result.panels.filter((p) => p.grooves?.length)).toHaveLength(16);
  const backs = result.panels.filter((p) => p.role === 'back');
  expect(backs).toHaveLength(4);
  expect(result.assemblyPlan.steps.filter((s) => s.titleKey === 'assembly.groovedBack')).toHaveLength(4);
  expect(backs.map((p) => panelWorldBox(p.placement, p).min.y)).toEqual([113, 1813, 113, 1613]);
});
