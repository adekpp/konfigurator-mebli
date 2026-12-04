import { describe, expect, it } from 'vitest';
import { defaultCatalog as catalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { presets } from '@/state/presets';

describe('Regał, komoda i szafka RTV', () => {
  it.each(['r5', 'r6', 'r7'] as const)('%s daje kompletną dokumentację i instrukcję', (key) => {
    const d = build(presets[key], catalog);
    expect(d.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
    expect(d.assemblyPlan.blockers).toEqual([]);
    expect(d.assemblyPlan.steps.length).toBeGreaterThan(10);
  });
  it('R6 — cztery prowadnice 400 mm, rzeczywiste cztery fronty i mocowania', () => {
    const d = build(presets.r6, catalog),
      layout = d.interiors[0];
    expect(layout?.drawers.map((dd) => dd.nl)).toEqual([400, 400, 400, 400]);
    const fronts = d.panels.filter((p) => p.role === 'drawerFacade');
    expect(fronts.map((p) => p.l)).toEqual([996, 996, 996, 996]);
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
    expect(
      d.panels
        .filter((p) => p.role === 'drawerFacade')
        .map((p) => p.machining.filter((h) => h.purpose === 'facadePilot').length),
    ).toEqual([4, 4]);
    expect(layout?.legs).toHaveLength(10);
    expect(d.hardware.filter((f) => f.itemId === 'klimas-kmh-4x30')).toHaveLength(8);
    expect(d.linear.filter((f) => f.itemId === 'blum-z31l1036a')).toHaveLength(0);
  });
});
