import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { presets } from '@/state/presets';

it('odtwarza ręczny bilans R2 oraz położenia szuflad i okuć we właściwych korpusach', () => {
  const design = build(presets.r2, defaultCatalog);
  expect(design.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  expect(design.assemblyPlan.blockers).toEqual([]);
  expect(design.cutList.reduce((n, row) => n + row.qty, 0)).toBe(44);
  expect(design.linear).toHaveLength(17);
  expect(design.panels.filter((p) => p.role === 'back').map((p) => [p.l, p.w])).toEqual([
    [1696, 1046],
    [596, 1046],
    [1496, 896],
    [796, 896],
  ]);
  const byKey = new Map(design.panels.map((p) => [p.key, p]));
  const rows = design.interiors
    .flatMap((i) => i.drawers)
    .map((drawer) => {
      const side = byKey.get(drawer.left);
      const front = byKey.get(drawer.front);
      const bottom = byKey.get(drawer.bottom);
      if (!side || !front || !bottom) throw Error('Brak fizycznej szuflady R2');
      return [
        side.l,
        side.w,
        front.l,
        front.w,
        bottom.l,
        bottom.w,
        drawer.leftSpacer,
        drawer.rightSpacer,
        drawer.sideClearance,
        panelWorldBox(bottom.placement, bottom).min.y,
      ];
    });
  expect(rows).toEqual([
    [500, 159, 433, 159, 498, 467, 0, 36, 12.5, 121],
    [500, 189, 433, 189, 498, 467, 0, 36, 12.5, 321],
  ]);
  expect(design.sliding.map((f) => [f.leafW, f.leafH, f.filling.w, f.filling.h, f.bottomRail?.length])).toEqual([
    [514, 1622, 507, 1620, 481],
    [439, 722, 432, 720, 406],
  ]);
  expect(design.interiors.flatMap((i) => i.rails).map((r) => r.to.x - r.from.x)).toEqual([861]);
  const counts = new Map(design.bom.hardware.map((row) => [row.itemId, row.qty]));
  expect(counts.get('gtv-h45-prestige-500')).toBe(2);
  expect(counts.get('hettich-vhs-27-32')).toBe(20);
  expect(design.panels.flatMap((p) => p.machining.filter((h) => h.purpose === 'moduleConnector'))).toHaveLength(40);
  const steps = design.assemblyPlan.steps;
  expect(steps.filter((s) => s.titleKey === 'assembly.couple')).toHaveLength(5);
  const lastJoint = steps.findLastIndex((s) => s.titleKey === 'assembly.couple');
  const firstInsert = steps.findIndex((s) => s.titleKey === 'assembly.drawerInsert');
  expect(firstInsert).toBeGreaterThan(lastJoint);
  expect(steps.filter((s) => s.titleKey === 'assembly.drawerInsert')).toHaveLength(2);
});
