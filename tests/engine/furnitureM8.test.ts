import { describe, expect, it } from 'vitest';
import { defaultCatalog as catalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Project } from '@/core/model/schema';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { presets } from '@/state/presets';

describe('Korpusy i wyposażenie mebli', () => {
  function change(p: Project, edit: (u: Project['units'][number]) => void) {
    const copy = structuredClone(p);
    const unit = copy.units[0];
    if (!unit) throw Error('Brak mebla');
    edit(unit);
    return build(copy, catalog);
  }
  it('pojedyncza zmiana dekoru zachowuje grubość, a wspólna zmiana przelicza front, korpus i uchwyt', () => {
    const project = presets.r6;
    const original = build(project, catalog).panels.find((p) => p.role === 'drawerFacade');
    if (!original) throw Error('Brak frontu');
    const invalid = change(project, (u) => {
      u.overrides = { [original.key]: { boardId: 'kronospan-8685-sm-16' } };
    });
    expect(invalid.diagnostics).toContainEqual(
      expect.objectContaining({ key: 'material.overrideThickness', severity: 'error' }),
    );
    expect(invalid.panels.find((p) => p.key === original.key)?.t).toBe(18);
    const valid = change(project, (u) => {
      u.overrides = { [original.key]: { boardId: 'egger-u708-st9-18' } };
    });
    expect(valid.panels.find((p) => p.key === original.key)).toMatchObject({ t: 18, boardId: 'egger-u708-st9-18' });
    const all = change(project, (u) => {
      u.materials.fronts = 'kronospan-8685-sm-16';
    });
    expect(all.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const p = all.panels.find((p) => p.key === original.key);
    if (!p) throw Error('Brak frontu');
    expect(p.t).toBe(16);
    expect(panelWorldBox(p.placement, p).min.z).toBe(434);
    expect(all.interiors[0]?.drawers[0]?.facade?.handleCentre.z).toBe(450);
    expect(all.panels.find((p) => p.role === 'top')?.w).toBe(447);
    expect(all.panels.find((p) => p.role === 'bottom')?.w).toBe(431);
  });
  it('podczas pełnego wysuwu przesuwa całą skrzynkę wraz z frontem, prowadnice i nóżki pozostają przy korpusie', () => {
    for (const preset of [presets.r6, presets.r7]) {
      const design = build(preset, catalog),
        drawer = design.interiors[0]?.drawers[0];
      if (!drawer?.facade) throw Error('Brak frontu');
      const closed = buildSceneModel(design, catalog),
        open = buildSceneModel(design, catalog, drawer.facade.key);
      const before = [...closed.panels, ...closed.profiles];
      const after = new Map([...open.panels, ...open.profiles].map((b) => [b.id, b]));
      for (const b of before) {
        const moves =
          [drawer.left, drawer.right, drawer.front, drawer.back, drawer.bottom, drawer.facade.key].includes(
            b.partKey,
          ) && !b.id.endsWith('/runner');
        expect(after.get(b.id)?.centre.z).toBeCloseTo(b.centre.z + (moves ? drawer.nl : 0));
      }
    }
  });
  it('odrzuca złą wysokość nóżek i zbyt szeroką skrzynkę oraz ruch przez drzwi w tej samej bryle', () => {
    const codes = (d: ReturnType<typeof build>) =>
      d.diagnostics.filter((v) => v.severity === 'error').map((v) => v.key);
    expect(
      codes(
        change(presets.r6, (u) => {
          u.construction.base = { kind: 'legs', h: 102, legSystemId: 'gtv-bd867-100' };
        }),
      ),
    ).toContain('leg.height');
    expect(
      codes(
        change(presets.r7, (u) => {
          u.construction.base = { kind: 'legs', h: 111, legSystemId: 'gtv-sqa100-01' };
        }),
      ),
    ).toContain('leg.height');
    expect(
      codes(
        change(presets.r6, (u) => {
          u.construction.frontGaps = { outer: 2, between: 0 };
        }),
      ),
    ).toContain('drawer.facadeCollision');
    expect(
      codes(
        change(presets.r6, (u) => {
          u.construction.back = { kind: 'groove', groove: { w: 4, d: 6, inset: 21 } };
        }),
      ),
    ).toContain('leg.space');
    expect(
      codes(
        change(presets.r6, (u) => {
          u.dims.w = 1300;
        }),
      ),
    ).toContain('drawer.facadeFit');
    expect(
      codes(
        change(presets.r6, (u) => {
          const f = presets.r1a.units[0]?.fronts[0];
          if (f) u.fronts = [{ ...f, id: 'drzwi' }];
        }),
      ),
    ).toContain('drawer.unsupportedFront');
  });
  it('Stopy R7 podpierają obie przegrody i środek wieńca', () => {
    const d = build(presets.r7, catalog);
    expect([...new Set(d.interiors[0]?.legs?.map((l) => l.centre.x))]).toEqual([58.25, 377, 900, 1423, 1741.75]);
    expect(d.panels.find((p) => p.role === 'bottom')?.machining.filter((h) => h.purpose === 'legMark')).toHaveLength(
      40,
    );
    expect(d.hardware.filter((h) => h.itemId === 'klimas-kmh-4x16')).toHaveLength(40);
  });
  it.each(['r5', 'r6', 'r7'] as const)('%s daje kompletną dokumentację i instrukcję', (key) => {
    const d = build(presets[key], catalog);
    expect(d.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
    expect(d.assemblyPlan.blockers).toEqual([]);
    expect(d.assemblyPlan.steps.length).toBeGreaterThan(10);
  });
  it.each([
    ['r5', 800, 1800, 350, 1782, 347],
    ['r6', 1000, 800, 450, 682, 429],
    ['r7', 1800, 450, 400, 332, 379],
  ] as const)('%s przykrywa boki pełnym blatem i przenosi obrzeża do listy formatek', (key, w, h, d, sideL, sideW) => {
    const result = build(presets[key], catalog);
    const top = result.panels.find((p) => p.role === 'top');
    const left = result.panels.find((p) => p.role === 'sideLeft');
    const right = result.panels.find((p) => p.role === 'sideRight');
    if (!top || !left || !right) throw Error('Brak blatu lub boków');
    expect(panelWorldBox(top.placement, top)).toEqual({ min: { x: 0, y: h - 18, z: 3 }, max: { x: w, y: h, z: d } });
    for (const side of [left, right]) {
      expect(side).toMatchObject({ l: sideL, w: sideW });
      expect(panelWorldBox(side.placement, side).max.y).toBe(h - 18);
      expect(side.edges).toEqual({ D1: 'abs-22x0.8-bialy' });
      expect(
        result.hardware.some(
          (h) =>
            h.assembly.action === 'join' && h.assembly.parts.includes(top.key) && h.assembly.parts.includes(side.key),
        ),
      ).toBe(true);
    }
    expect(result.cutList.find((row) => row.partKeys.includes(top.key))).toMatchObject({
      l: w,
      w: d - 3,
      cutL: w - 1.6,
      cutW: d - 3.8,
      D1: 'abs-22x0.8-bialy',
      S1: 'abs-22x0.8-bialy',
      S2: 'abs-22x0.8-bialy',
    });
  });
  it.each(['r5', 'r6', 'r7'] as const)('%s montuje blat z Minifix bez wiercenia od góry', (key) => {
    const result = build(presets[key], catalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.assemblyPlan.blockers).toEqual([]);
    const top = result.panels.find((p) => p.role === 'top');
    if (!top) throw Error('Brak blatu');
    expect(top.machining.filter((hole) => hole.purpose === 'camBolt').length).toBeGreaterThan(0);
    expect(top.machining.filter((hole) => hole.face === 'B')).toEqual([]);
  });
  it.each(['r5', 'r6', 'r7'] as const)('%s dopuszcza montaż blatu na konfirmaty', (key) => {
    const result = change(presets[key], (u) => {
      u.construction.connector = { systemId: 'konfirmat-7x50', autoSwitch: false };
    });
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.assemblyPlan.blockers).toEqual([]);
    expect(result.panels.find((p) => p.role === 'top')?.machining).toContainEqual(
      expect.objectContaining({ face: 'B', purpose: 'confirmat', depth: 'through' }),
    );
  });
  it('zachowuje wymiary zapisanego R7 z wieńcem między bokami', () => {
    for (const explicit of [true, false]) {
      const result = change(presets.r7, (u) => {
        u.construction.connector = { systemId: 'konfirmat-7x50', autoSwitch: false };
        if (explicit) u.construction.top = 'between';
        else delete u.construction.top;
      });
      expect(result.panels.find((p) => p.role === 'top')).toMatchObject({ l: 1764, w: 379 });
      expect(result.panels.find((p) => p.role === 'sideLeft')).toMatchObject({ l: 350, w: 379 });
      expect(result.panels.filter((p) => p.role === 'drawerFacade').map((p) => [p.l, p.w])).toEqual([
        [374, 346],
        [374, 346],
      ]);
    }
  });
  it.each(['r1a', 'r1b', 'r2', 'r3', 'r4'] as const)('%s zachowuje osadzenie drzwi po zmianie blatu', (key) => {
    const before = build(presets[key], catalog);
    const result = change(presets[key], (u) => {
      u.construction.top = 'over';
    });
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.assemblyPlan.blockers).toEqual([]);
    expect(result.sliding).toEqual(before.sliding);
    expect(result.interiors.map((i) => i.hinged)).toEqual(before.interiors.map((i) => i.hinged));
    expect(result.niches).toEqual(before.niches);
    expect(result.modules).toEqual(before.modules);
    for (const module of result.modules) {
      const top = result.panels.find((p) => p.key === `${module.partPrefix}/top`);
      if (!top) throw Error('Brak blatu modułu');
      const box = panelWorldBox(top.placement, top);
      expect(box.min.x).toBe(module.bounds.min.x);
      expect(box.max.x).toBe(module.bounds.max.x);
      expect(box.max.y).toBe(module.bounds.max.y);
    }
  });
  it('R6 — cztery prowadnice 400 mm, rzeczywiste cztery fronty i mocowania', () => {
    const d = build(presets.r6, catalog),
      layout = d.interiors[0];
    expect(layout?.drawers.map((dd) => dd.nl)).toEqual([400, 400, 400, 400]);
    const fronts = d.panels.filter((p) => p.role === 'drawerFacade');
    expect(fronts.map((p) => p.l)).toEqual([996, 996, 996, 996]);
    expect(fronts.map((p) => p.w)).toEqual([181, 164, 164, 163]);
    expect(fronts.map((p) => p.machining.length)).toEqual([10, 10, 10, 10]);
    expect(d.hardware.filter((f) => f.itemId === 'blum-z9610e1')).toHaveLength(4);
    expect(layout?.legs).toHaveLength(6);
    expect(d.hardware.filter((f) => f.itemId === 'blum-zsf39a2')).toHaveLength(8);
    expect(d.linear.filter((f) => f.itemId === 'blum-z31l1036a')).toHaveLength(0);
    const first = fronts[0];
    if (!first) throw new Error('Brak frontu');
    expect(panelWorldBox(first.placement, first).max.z).toBe(450);
  });
  it('R7 — dwie skrzynki GTV H45, fronty nakładane i otwarta wnęka', () => {
    const d = build(presets.r7, catalog),
      layout = d.interiors[0];
    expect(layout?.drawers.map((dd) => dd.nl)).toEqual([350, 350]);
    const fronts = d.panels.filter((p) => p.role === 'drawerFacade');
    expect(fronts.map((p) => [p.l, p.w])).toEqual([
      [374, 328],
      [374, 328],
    ]);
    expect(fronts.map((p) => panelWorldBox(p.placement, p).max)).toEqual([
      { x: 376, y: 430, z: 400 },
      { x: 1798, y: 430, z: 400 },
    ]);
    expect(fronts.map((p) => p.machining.filter((h) => h.purpose === 'facadePilot').length)).toEqual([4, 4]);
    expect(layout?.legs).toHaveLength(10);
    expect(d.hardware.filter((f) => f.itemId === 'klimas-kmh-4x30')).toHaveLength(8);
    expect(d.linear.filter((f) => f.itemId === 'blum-z31l1036a')).toHaveLength(0);
  });
});
