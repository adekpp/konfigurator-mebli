import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import { build } from '@/core/engine/build';
import { solveNiche } from '@/core/engine/layout/niche';
import { presets } from '@/state/presets';
import golden from '../../fixtures/golden/R4-wneka.json';

function example() {
  const project = structuredClone(presets.r4);
  const unit = project.units[0];
  if (!unit?.niche) throw Error('Brak wnęki R4');
  return { project, unit, niche: unit.niche, run: () => build(project, defaultCatalog) };
}

describe('zabudowa wnękowa R4', () => {
  it('zachowuje podział, wykończenie i identyfikatory przy przejściu na front wnękowy', () => {
    const source = structuredClone(presets.r1a),
      { niche } = example(),
      unit = source.units[0];
    if (!unit) throw Error('Brak szafy');
    const converted = applyCommand(source, { type: 'setNiche', unitId: unit.id, niche });
    expect(converted.ok).toBe(true);
    if (!converted.ok) return;
    const opened = converted.project.units[0];
    expect(opened?.bodies).toEqual(unit.bodies);
    expect(opened?.fronts[0]).toMatchObject({ id: unit.fronts[0]?.id, mount: 'niche' });
    expect(opened?.fronts[0]).not.toHaveProperty('tierId');
    const r3 = presets.r3;
    expect(applyCommand(r3, { type: 'setNiche', unitId: r3.units[0]?.id ?? '', niche })).toMatchObject({
      ok: false,
      refusal: { code: 'nicheFronts' },
    });
  });
  it('zgadza się z ręcznym wzorcem drzwi, rozkroju i zakupów R4', () => {
    const r = example().run(),
      front = r.sliding[0],
      dims = r.niches?.[0]?.dims;
    expect([dims?.w, dims?.h, dims?.d]).toEqual(golden.carcass);
    expect([r.modules[0]?.bounds.min.x, ...r.modules.map((m) => m.bounds.max.x)]).toEqual(golden.moduleEdges);
    if (!front) throw Error('Brak wspólnego frontu');
    expect([front.opening.x1 - front.opening.x0, front.opening.y1 - front.opening.y0]).toEqual(golden.opening);
    for (const leaf of front.leaves) expect([leaf.x1 - leaf.x0, front.leafY1 - front.leafY0]).toEqual(golden.leaf);
    expect(front.tracks.map((t) => t.length)).toEqual(golden.tracks);
    const filling = r.cutList.find((row) => row.labels.includes('SZ1-SK1-WP'));
    expect([filling?.cutL, filling?.cutW, filling?.qty]).toEqual(golden.filling);
    for (const [label, expected] of Object.entries(golden.cutBlanks)) {
      const row = r.cutList.find((row) => row.labels.includes(label));
      expect([row?.cutL, row?.cutW]).toEqual(expected);
    }
    for (const [id, count] of Object.entries(golden.hardware))
      expect(r.bom.hardware.find((i) => i.itemId === id)?.qty).toBe(count);
  });
  it('wyznacza wspólny pionowy prostokąt, gdy ściany pochylają się równolegle', () => {
    const n = solveNiche(
      'szafa',
      {
        w: [2400, 2400, 2400],
        h: [2480, 2480, 2480],
        d: 730,
        plumb: { l: -20, r: 20 },
        clearance: { side: 50, top: 90 },
      },
      95,
    );
    expect(n.opening).toMatchObject({ x0: 70, x1: 2350, y1: 2390, zFront: 730 });
    expect(n.dims).toEqual({ w: 2280, h: 2390, d: 635 });
  });
  it('generuje trzy korpusy, jeden front i półfabrykaty według ręcznej geometrii', () => {
    const { run } = example();
    const r = run();
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(r.assemblyPlan.blockers).toEqual([]);
    expect(r.niches?.[0]?.dims).toEqual({ w: 2300, h: 2390, d: 635 });
    expect(r.modules.map((m) => [m.bounds.min.x, m.bounds.max.x])).toEqual([
      [50, 817],
      [817, 1584],
      [1584, 2350],
    ]);
    expect(r.sliding).toHaveLength(1);
    expect(r.sliding[0]?.leaves).toHaveLength(3);
    expect(r.sliding[0]?.tracks.map((t) => t.length)).toEqual([2300, 2300]);
    expect(r.panels.filter((p) => p.role === 'nicheFiller').map((p) => p.scribeBlank)).toEqual([
      { l: 2540, w: 104 },
      { l: 2540, w: 106 },
    ]);
    expect(r.panels.find((p) => p.role === 'nicheFascia')).toMatchObject({
      l: 2300,
      w: 72,
      scribeBlank: { l: 2300, w: 132 },
    });
    expect(r.cutList.find((p) => p.labels.includes('SZ1-MS-L'))).toMatchObject({ cutL: 2540, cutW: 103.2 });
    expect(r.bom.hardware.find((x) => x.itemId === 'wkret-spax-4x30')?.qty).toBe(30);
    const steps = r.assemblyPlan.steps;
    const added = steps.flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => p.key));
    expect(added.toSorted()).toEqual([...r.panels, ...r.linear].map((p) => p.key).toSorted());
    const trimEnd = steps.findLastIndex((s) => s.titleKey === 'assembly.nicheTrim'),
      track = steps.findIndex((s) => s.titleKey === 'assembly.track');
    expect(trimEnd).toBeGreaterThan(0);
    expect(track).toBeGreaterThan(trimEnd);
    expect(steps[track]?.instruction).toContain('spodu płyty nośnej');
    expect(steps[track + 1]?.instruction).toContain('fischer SX Plus');
  });
  it('obsługuje tor na równym suficie i zgłasza nierówność lub niepotwierdzone mocowanie', () => {
    const { niche, run } = example();
    niche.topTrack = 'ceiling';
    expect(run().diagnostics.map((d) => d.key)).toContain('niche.ceiling');
    niche.h = [2480, 2480, 2480];
    expect(run().assemblyPlan.blockers[0]?.message).toContain('stropu');
    niche.ceilingFixing = 'Mocowanie stropowe z projektu';
    const r = run();
    expect(r.assemblyPlan.blockers).toEqual([]);
    expect(r.panels.some((p) => p.role === 'nicheHeader')).toBe(false);
    expect(r.sliding[0]?.opening.y1).toBe(2480);
    expect(r.bom.hardware.some((x) => x.itemId === 'mocowanie-toru-sufit')).toBe(true);
  });
  it('przeszkoda w drodze drzwi i wewnątrz korpusu ma własną diagnostykę', () => {
    const { niche, run } = example();
    const pipe = { id: 1, name: 'Rura', x: 200, y: 300, z: 680, w: 30, h: 200, d: 30 };
    niche.obstacles = [pipe];
    expect(run().diagnostics.find((d) => d.key === 'niche.obstacle')?.params).toEqual({
      name: 'Rura',
      part: 'tory i droga skrzydeł',
    });
    pipe.z = 400;
    expect(run().diagnostics.find((d) => d.key === 'niche.obstacle')?.params.part).toContain('korpus B1');
  });
  it('przesuwa punkt wkrętu poza przeszkodę albo blokuje montaż przy całkowicie zajętej drodze narzędzia', () => {
    const { niche, run } = example();
    const obstacle = { id: 1, name: 'Instalacja nad progiem', x: 28, y: 70, z: 745, w: 25, h: 10, d: 20 };
    niche.obstacles = [obstacle];
    const r = run();
    expect(r.assemblyPlan.blockers).toEqual([]);
    expect(r.hardware.filter((f) => f.assembly.parts[0]?.endsWith('/MS-L')).map((f) => f.position.y)).toEqual([
      103, 1195, 2315,
    ]);
    obstacle.y = 0;
    obstacle.h = 2500;
    const denied = run();
    expect(denied.diagnostics.filter((d) => d.key === 'niche.fixing').map((d) => d.params.part)).toEqual(['MS-L']);
    expect(denied.assemblyPlan.steps).toHaveLength(0);
  });
});
