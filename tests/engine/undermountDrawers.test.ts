import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import { presets } from '@/state/presets';

function cabinet(options: { systemId: string; depth?: number; placement?: 'internal' | 'external'; height?: number }) {
  const project = structuredClone(presets.empty);
  const unit = project.units[0];
  const tier = unit?.bodies[0]?.tiers[0];
  if (!unit || !tier || tier.interior.kind !== 'cell') throw new Error('Brak pustego korpusu');
  unit.dims = { w: 600, h: 850, d: options.depth ?? 600 };
  tier.interior.insert = {
    id: `n${project.nextId++}`,
    kind: 'drawers',
    items: [{ id: `n${project.nextId++}`, height: { mm: options.height ?? 200 } }],
    systemId: options.systemId,
    nl: 500,
    spacer: 'auto',
    placement: options.placement ?? 'internal',
  };
  return build(project, defaultCatalog);
}

it.each([
  ['hettich-quadro-v6', 500, 518, 12.5, 'hettich-quadro-catches', 2, [37, 69, 261, 325]],
  ['grass-dynapro-40', 490, 522, 10, 'grass-dynapro-2d', 0, [37, 69, 293, 325]],
] as const)(
  'buduje %s, obróbkę i listę zakupów z jednej geometrii',
  (systemId, depth, width, recess, locks, pinCount, offsets) => {
    const result = cabinet({ systemId });
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const drawer = result.interiors.flatMap(({ drawers }) => drawers)[0];
    if (!drawer?.undermount) throw new Error('Brak szuflady z prowadnicą ukrytą');
    const { runnerFront } = drawer.undermount;
    const find = (key: string) => {
      const panel = result.panels.find((part) => part.key === key);
      if (!panel) throw new Error(`Brak formatki ${key}`);
      return panel;
    };
    const side = find(drawer.left);
    const bottom = find(drawer.bottom);
    const back = find(drawer.back);
    const hostKey = drawer.supports[0];
    if (!hostKey) throw new Error('Brak boku korpusu');
    const host = find(hostKey);
    expect(side.l).toBe(depth);
    expect(bottom).toMatchObject({ l: depth - 32, w: width, t: 16 });
    const floor = panelWorldBox(bottom.placement, bottom).min.y;
    expect(floor - panelWorldBox(side.placement, side).min.y).toBe(recess);
    expect(panelWorldBox(back.placement, back).min.y).toBe(floor);
    expect(back.machining.filter(({ purpose }) => purpose === 'undermountRearPin')).toHaveLength(pinCount);
    expect(
      host.machining
        .filter(({ purpose }) => purpose === 'undermountRunnerMark')
        .map((hole) => runnerFront - toWorld(host.placement, hole).z),
    ).toEqual(offsets);
    expect(result.bom.hardware).toContainEqual(expect.objectContaining({ itemId: locks, qty: 1 }));
    expect(result.bom.hardware).toContainEqual(expect.objectContaining({ itemId: 'undermount-screw-4x16', qty: 8 }));
    expect(result.bom.hardware).not.toContainEqual(expect.objectContaining({ itemId: 'gtv-h45-mocowanie' }));
    expect(result.assemblyPlan.blockers).toEqual([]);
    expect(
      result.assemblyPlan.steps.find(({ titleKey }) => titleKey === 'assembly.undermountDrawerRunners'),
    ).toBeDefined();
  },
);

it.each(['hettich-quadro-v6', 'grass-dynapro-40'])(`montuje zewnętrzny front na skrzynce %s`, (systemId) => {
  const result = cabinet({ systemId, placement: 'external' });
  expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
  const drawer = result.interiors.flatMap(({ drawers }) => drawers)[0];
  expect(drawer?.facade).toBeDefined();
  expect(result.assemblyPlan.blockers).toEqual([]);
});

it('podaje potrzebną wysokość skrzynki i okuć nad dnem', () => {
  const result = cabinet({ systemId: 'grass-dynapro-40', height: 128 });
  expect(result.diagnostics.find(({ key }) => key === 'drawer.undermountHeight')?.params).toEqual({
    actual: 128,
    required: 149,
  });
});

it('podaje brakujący wymiar za przeszkodą dla frontu wewnętrznego GRASS', () => {
  const result = cabinet({ systemId: 'grass-dynapro-40', depth: 520 });
  expect(result.diagnostics.find(({ key }) => key === 'drawer.undermountDepth')?.params).toEqual({
    index: 1,
    actual: 517,
    required: 521,
  });
});
