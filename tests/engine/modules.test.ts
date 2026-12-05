import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { visibleModuleCaps } from '@/core/engine/joints/moduleCaps';
import { solveModules } from '@/core/engine/layout/modules';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate, sub } from '@/core/geometry/vec';
import { decodeProjectJson } from '@/core/model/file';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';

function fixture() {
  const file = new URL('../../fixtures/projects/M5-korpusy-2x2.json', import.meta.url);
  const data = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!data.ok) throw new Error('Błędny plik wzorca M5.');
  const project = data.project;
  const unit = project.units[0];
  const left = unit?.bodies[0];
  const right = unit?.bodies[1];
  const upper = right?.tiers[1];
  if (!unit || !left || !right || !upper) throw new Error('Brak modułu wzorca.');
  return { project, unit, left, right, upper };
}

it('zamyka obie osie także z niepodzielną resztą i informuje o niewykonalnej długości boku', () => {
  const { unit, left } = fixture();
  unit.bodies.forEach((body) => {
    body.width = { flex: 1 };
  });
  unit.dims.w = 1801;
  unit.dims.h = 2401;
  const positions = solveModules(unit, 1).modules.map(({ bounds: { min, max } }) => [min.x, max.x, min.y, max.y]);
  expect(positions).toEqual([
    [0, 901, 0, 1800],
    [0, 901, 1800, 2401],
    [901, 1801, 0, 1601],
    [901, 1801, 1601, 2401],
  ]);
  const first = left.tiers[0];
  if (!first) throw new Error('Brak poziomu podstawowego');
  first.height = { mm: 1800.5 };
  const coarse = solveModules(unit, 1);
  expect(coarse.diagnostics.map(({ key, targets }) => [key, targets.nodes])).toEqual([
    ['carcass.heightPrecision', ['ld']],
    ['carcass.heightPrecision', ['lg']],
  ]);
  expect(coarse.modules.map((m) => m.tierId)).toEqual(['pd', 'pg']);
  const fine = solveModules(unit, 0.5);
  expect(fine.diagnostics).toEqual([]);
  expect(fine.modules[1]?.bounds.min.y).toBe(1800.5);
});

it('dzieli tylko rzeczywiście za szerokie plecy, na osi przegrody liczonej od początku modułu', () => {
  const { project, unit, right } = fixture();
  unit.dims.w = 3200;
  unit.fronts = [];
  for (const tier of right.tiers) {
    tier.interior = {
      kind: 'split',
      axis: 'x',
      id: `${tier.id}-root`,
      children: [
        { kind: 'cell', id: `${tier.id}-a` },
        { kind: 'cell', id: `${tier.id}-b` },
      ],
      sizes: [{ flex: 1 }, { flex: 1 }],
      dividers: [{ id: `${tier.id}-p`, kind: 'partition' }],
    };
  }
  const built = build(project, defaultCatalog);
  const split = built.diagnostics.filter((d) => d.key === 'back.split');
  expect(split).toHaveLength(2);
  expect(split.map((d) => d.targets.parts)).toEqual([
    ['szafa/prawa.pd/back:1', 'szafa/prawa.pd/back:2'],
    ['szafa/prawa.pg/back:1', 'szafa/prawa.pg/back:2'],
  ]);
  const backs = built.panels.filter((p) => p.role === 'back' && p.key.startsWith('szafa/prawa.pg/'));
  expect(
    backs.map((p) => {
      const box = panelWorldBox(p.placement, p);
      return [box.min.x, box.max.x];
    }),
  ).toEqual([
    [802, 1999],
    [2001, 3198],
  ]);
});

it('odtwarza obwiednie, podwójne ściany, światła i formatki ręcznego przykładu 2 × 2', () => {
  const { project } = fixture();
  const built = build(project, defaultCatalog);
  expect(built.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  expect(built.diagnostics.some((d) => d.key === 'back.split')).toBe(false);
  expect(built.modules.map(({ bounds: { min, max } }) => [min.x, max.x, min.y, max.y, max.z])).toEqual([
    [0, 800, 0, 1800, 650],
    [0, 800, 1800, 2400, 650],
    [800, 1800, 0, 1600, 650],
    [800, 1800, 1600, 2400, 650],
  ]);
  expect(built.panels).toHaveLength(29);
  expect(built.linear).toHaveLength(17);
  expect(new Set(Object.values(built.partLabels)).size).toBe(46);
  expect(built.cutList.reduce((sum, row) => sum + row.qty, 0)).toBe(29);
  for (const [index, panel] of built.panels.entries()) {
    const box = panelWorldBox(panel.placement, panel);
    for (const other of built.panels.slice(index + 1))
      expect(boxesInterpenetrate(box, panelWorldBox(other.placement, other)), `${panel.key} / ${other.key}`).toBe(
        false,
      );
  }
  const backs = built.panels.filter((panel) => panel.role === 'back');
  expect(backs.map((p) => [p.l, p.w])).toEqual([
    [1696, 796],
    [596, 796],
    [1496, 996],
    [796, 996],
  ]);
  const plinths = built.panels.filter((p) => p.role.startsWith('plinth'));
  expect(plinths.map((p) => built.partLabels[p.key])).toEqual(['SZ1-B1-CK', 'SZ1-B1-CKT', 'SZ1-B2-CK', 'SZ1-B2-CKT']);
  const anchors = built.hardware.filter(({ assembly }) => assembly.action === 'anchor');
  expect(anchors.map((h) => [h.position.y, built.partLabels[h.assembly.parts[0] ?? '']])).toEqual([
    [2400, 'SZ1-B1-K2-WG'],
    [2400, 'SZ1-B1-K2-WG'],
    [2400, 'SZ1-B2-K2-WG'],
    [2400, 'SZ1-B2-K2-WG'],
  ]);
  expect(built.interiors.find((l) => l.tierId === 'pd')?.rails[0]?.from.x).toBeGreaterThan(818);
  expect(built.interiors.find((l) => l.tierId === 'pg')?.nodes[0]?.bounds).toEqual({
    min: { x: 818, y: 1618, z: 3 },
    max: { x: 1782, y: 2382, z: 555 },
  });
  const orders = slidingDoorDocuments(project, built, defaultCatalog);
  expect(orders.fronts.map((front) => [front.unitCode, front.openingWidth, front.openingHeight])).toEqual([
    ['SZ1-B1', 764, 1664],
    ['SZ1-B2-K2', 964, 764],
  ]);
});

it('przesuwa sprzęt i skrzydła nadstawki, zachowując obróbki w lokalnej ramie płyt i odległości od końca toru', () => {
  const { project, unit, right, upper } = fixture();
  const design = build(project, defaultCatalog);
  const shift = { x: 800, y: 1600, z: 0 };
  const standalone = build(
    {
      ...project,
      units: [
        {
          ...unit,
          dims: { w: 1000, h: 800, d: 650 },
          construction: { ...unit.construction, base: { kind: 'none' } },
          bodies: [{ ...right, width: { flex: 1 }, tiers: [{ ...upper, height: { flex: 1 } }] }],
          fronts: unit.fronts.filter((front) => front.kind === 'sliding' && front.tierId === upper.id),
        },
      ],
    },
    defaultCatalog,
  );
  for (const single of standalone.panels) {
    const member = design.panels.find((p) => p.key === single.key);
    expect(member?.machining.filter((hole) => hole.purpose === 'confirmat')).toEqual(
      single.machining.filter((hole) => hole.purpose === 'confirmat'),
    );
    if (!member) throw new Error(single.key);
    expect(sub(member.placement.origin, shift)).toEqual(single.placement.origin);
  }
  const track = design.sliding.find((layout) => layout.tierId === upper.id);
  expect(track?.opening).toEqual({ x0: 818, x1: 1782, y0: 1618, y1: 2382, zRear: 3, zFront: 650 });
  expect(track?.tracks).toEqual(standalone.sliding[0]?.tracks);
  for (const [index, leaf] of (track?.leaves ?? []).entries())
    expect(leaf.x0 - shift.x).toBe(standalone.sliding[0]?.leaves[index]?.x0);
  const subParts = new Set(standalone.linear.map((p) => p.key));
  const screws = design.hardware.filter(
    (h) => h.assembly.action === 'track' && subParts.has(h.assembly.parts[0] ?? ''),
  );
  const singleScrews = standalone.hardware.filter((h) => h.assembly.action === 'track');
  expect(screws).toHaveLength(singleScrews.length);
  for (const [i, screw] of screws.entries()) {
    const local = singleScrews[i]?.position;
    expect(local).toBeDefined();
    if (!local) continue;
    const offset = sub(screw.position, local);
    for (const axis of ['x', 'y', 'z'] as const) expect(offset[axis]).toBeCloseTo(shift[axis], 8);
  }
});

it('łączy pięć styków po cztery razy, z parą współosiowych otworów dla każdego kompletu', () => {
  const { project } = fixture();
  const built = build(project, defaultCatalog);
  const joints = built.hardware.filter((h) => h.assembly.action === 'couple');
  expect(joints).toHaveLength(20);
  expect([...Map.groupBy(joints, (h) => h.assembly.parts.join('|')).values()].map((group) => group.length)).toEqual([
    4, 4, 4, 4, 4,
  ]);
  expect(built.bom.hardware.find((row) => row.itemId === 'hettich-vhs-27-32')).toMatchObject({
    qty: 20,
    packSize: 100,
    packages: 1,
  });
  const bores = built.panels.flatMap((p) =>
    p.machining
      .filter((h) => h.purpose === 'moduleConnector')
      .map((h) => ({ key: p.key, at: toWorld(p.placement, h) })),
  );
  expect(bores).toHaveLength(40);
  for (const { position, assembly } of joints) {
    const lateral = assembly.parts[0]?.endsWith('/side:R');
    const normal = lateral ? 'x' : 'y';
    const across = lateral ? 'y' : 'x';
    for (const [side, key] of assembly.parts.entries()) {
      const matched = bores.filter(
        (b) =>
          b.key === key && Math.abs(b.at[across] - position[across]) < 0.051 && Math.abs(b.at.z - position.z) < 0.051,
      );
      expect(matched).toHaveLength(1);
      expect(matched[0]?.at[normal]).toBeCloseTo(position[normal] + (side === 0 ? -18 : 18));
    }
  }
});

it('liczy zaślepki tylko dla widocznych łbów, pozostawiając konfirmaty na stykach boków i nadstawek', () => {
  const { project, left } = fixture();
  for (const tier of left.tiers) {
    tier.interior = {
      kind: 'split',
      axis: 'x',
      id: `${tier.id}-root`,
      children: [
        { kind: 'cell', id: `${tier.id}-a` },
        { kind: 'cell', id: `${tier.id}-b` },
      ],
      sizes: [{ flex: 1 }, { flex: 1 }],
      dividers: [{ id: `${tier.id}-p`, kind: 'partition' }],
    };
  }
  const design = build(project, defaultCatalog);
  const screws = design.hardware.filter((h) => h.assembly.action === 'join');
  const caps = design.hardware.filter((h) => h.assembly.action === 'finish');
  expect(screws.some((h) => h.position.x === 800)).toBe(true);
  expect(caps.some((h) => h.position.x === 800)).toBe(false);
  for (const [part, visible] of [
    ['szafa/lewa.ld/top', false],
    ['szafa/lewa.lg/top', true],
    ['szafa/lewa.ld/side:L', true],
    ['szafa/prawa.pg/side:R', true],
  ] as const) {
    const screwsOnFace = screws.filter((h) => h.assembly.parts[0] === part).map((h) => h.position);
    expect(screwsOnFace.length).toBeGreaterThan(0);
    expect(caps.filter((h) => h.assembly.parts[0] === part).map((h) => h.position)).toEqual(
      visible ? screwsOnFace : [],
    );
  }

  // Sąsiedni górny moduł zakrywa tylko część prawego boku lewego dolnego korpusu.
  const upperNeighbor = design.modules.filter((m) => m.tierId === 'ld' || m.tierId === 'pg');
  const sideCaps = screws
    .filter((h) => h.assembly.parts[0] === 'szafa/lewa.ld/side:R')
    .map((h) => ({ ...h, assembly: { ...h.assembly, action: 'finish' as const } }));
  const visible = visibleModuleCaps(upperNeighbor, design.panels, sideCaps);
  expect(visible.length).toBeGreaterThan(0);
  expect(visible.length).toBeLessThan(sideCaps.length);
  expect(visible).toEqual(sideCaps.filter((h) => h.position.y < 1600));
});

it('zachowuje konfirmaty i wiercenia blatu pod bokami nadstawki, pomija zakryte zaślepki', () => {
  const { project, unit } = fixture();
  unit.construction.top = 'over';
  const design = build(project, defaultCatalog);
  expect(design.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
  expect(design.assemblyPlan.blockers).toEqual([]);

  for (const [prefix, visible] of [
    ['szafa/lewa.ld', false],
    ['szafa/lewa.lg', true],
  ] as const) {
    const top = `${prefix}/top`;
    const sides = [`${prefix}/side:L`, `${prefix}/side:R`];
    const atSides = design.hardware.filter(
      ({ assembly: { parts } }) => parts[0] === top && parts[1] !== undefined && sides.includes(parts[1]),
    );
    const screws = atSides.filter(({ assembly }) => assembly.action === 'join');
    const caps = atSides.filter(({ assembly }) => assembly.action === 'finish');
    expect(screws).toHaveLength(8);
    expect(caps.map(({ position }) => position)).toEqual(visible ? screws.map(({ position }) => position) : []);
    expect(
      design.panels
        .find(({ key }) => key === top)
        ?.machining.filter(({ purpose, face }) => purpose === 'confirmat' && face === 'B'),
    ).toHaveLength(screws.length);
  }
});

it('lokalizuje wadliwy podział wysokości i nadal oblicza drugą kolumnę', () => {
  const { project, unit, left } = fixture();
  left.tiers.forEach((tier) => {
    tier.height = { mm: 1300 };
  });
  const result = build(project, defaultCatalog);
  expect(result.modules.map((m) => m.bodyId)).toEqual(['prawa', 'prawa']);
  expect(result.diagnostics).toContainEqual(
    expect.objectContaining({
      key: 'carcass.heightSplit',
      params: { reason: 'segmentOverconstrained', extent: 2400, fixed: 2600 },
      targets: { nodes: [left.id] },
    }),
  );
  unit.bodies.forEach((body) => {
    body.width = { mm: 600 };
  });
  const invalid = build(project, defaultCatalog);
  expect(invalid.modules).toEqual([]);
  expect(invalid.diagnostics).toContainEqual(
    expect.objectContaining({
      key: 'carcass.widthSplit',
      params: { reason: 'segmentUnderconstrained', extent: 1800, fixed: 1200 },
      targets: { nodes: [unit.id] },
    }),
  );
});

it('zachowuje wspólny układ szuflady i jej prowadnic po przesunięciu modułu w obu osiach', () => {
  const { project, upper } = fixture();
  upper.interior = {
    kind: 'split',
    axis: 'x',
    id: 'podzial',
    sizes: [{ flex: 1 }, { flex: 1 }],
    dividers: [{ id: 'przegroda', kind: 'partition' }],
    children: [
      {
        kind: 'cell',
        id: 'lewa-komora',
        insert: {
          id: 'komplet',
          kind: 'drawers',
          placement: 'internal',
          systemId: 'gtv-h45-prestige',
          spacer: 'auto',
          nl: 'auto',
          items: [{ id: 'szuflada', height: { mm: 200 } }],
        },
      },
      { kind: 'cell', id: 'prawa-komora' },
    ],
  };
  const design = build(project, defaultCatalog);
  expect(design.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  expect(design.assemblyPlan.blockers).toEqual([]);
  const drawer = design.interiors.find((i) => i.tierId === upper.id)?.drawers[0];
  if (!drawer) throw new Error('Brakuje szuflady w prawej nadstawce');
  const front = design.panels.find((p) => p.key === drawer.front);
  if (!front) throw new Error('Brakuje czoła szuflady');
  const bounds = panelWorldBox(front.placement, front);
  expect(drawer.nl).toBe(500);
  expect(bounds.min.x).toBeGreaterThan(818);
  // 1618 mm do lica wieńca + 6 mm na łeb łącznika + 3 mm luzu ruchowego + dno HDF 3 mm.
  expect(bounds.min.y).toBe(1630);
  expect(Object.values(design.partLabels)).toContain('SZ1-B2-K2-SF1-CZ');
  const steps = design.assemblyPlan.steps;
  const seated = steps.findIndex((s) => s.title.includes('Osadź nadstawkę SZ1-B2-K2'));
  const runners = steps.findIndex((s) => s.title.includes('Zamontuj prowadnice 500 mm do SZ1-B2-K2-SF1-CZ'));
  expect(seated).toBeGreaterThan(0);
  expect(runners).toBeGreaterThan(seated);
  expect(steps[runners]?.instruction).toContain('95 mm za przednią krawędzią');
});

it('mierzy postawienie osobnych korpusów i zachowuje pamięć podręczną sąsiedniego poziomu po edycji', () => {
  const { project, unit, upper } = fixture();
  const catalog = { ...defaultCatalog, deriveSlidingSystem: vi.fn(defaultCatalog.deriveSlidingSystem) };
  const before = build({ ...project, room: { ceilingH: 2450 } }, catalog);
  expect(before.diagnostics.some((d) => d.key === 'standUp')).toBe(false);
  expect(catalog.deriveSlidingSystem).toHaveBeenCalledTimes(2);
  const leftDoor = before.sliding[0];
  unit.fronts.forEach((front) => {
    if (front.kind === 'sliding' && front.tierId === upper.id) front.softClose = true;
  });
  const after = build(project, catalog);
  expect(after.sliding[0]).toBe(leftDoor);
  expect(catalog.deriveSlidingSystem).toHaveBeenCalledTimes(3);
  const low = build({ ...project, room: { ceilingH: 1800 } }, catalog);
  expect(low.diagnostics.filter((d) => d.key === 'carcass.ceiling').map((d) => d.targets.nodes)).toEqual([
    ['lg'],
    ['pg'],
  ]);
  expect(low.diagnostics.filter((d) => d.key === 'standUp').map((d) => d.targets.nodes)).toEqual([['ld']]);
});
