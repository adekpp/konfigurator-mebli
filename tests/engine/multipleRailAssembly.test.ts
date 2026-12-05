import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { presets } from '@/state/presets';

function wardrobe() {
  const project = structuredClone(presets.r1a);
  const unit = project.units[0];
  const tier = unit?.bodies[0]?.tiers[0];
  const front = unit?.fronts[0];
  if (!unit || !tier || front?.kind !== 'sliding') throw new Error('Brak korpusu wzorca R1a');

  project.room = { ceilingH: 3000 };
  unit.dims = { w: 950, h: 2300, d: 1300 };
  tier.interior = {
    id: tier.interior.id,
    kind: 'cell',
    insert: { kind: 'rail', id: `n${project.nextId++}`, systemId: 'drazek-owalny-30x15', arrangement: 'both' },
  };
  return { project, unit, tier, front };
}

it('podaje osie czterech gniazd na każdym boku i pokazuje osadzanie tylnych drążków od tyłu', () => {
  const { project, unit, front } = wardrobe();
  unit.construction.back = { kind: 'none' };
  unit.construction.twoSidedMounting = 'Usztywnienie i zamocowanie zgodne z uzgodnieniem wykonawcy.';
  unit.fronts.push({ ...front, id: `n${project.nextId++}`, side: 'rear' });

  const result = build(project, defaultCatalog);
  expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
  const rails = result.interiors.flatMap(({ rails }) => rails);
  expect(rails).toHaveLength(4);
  expect(new Set(rails.map(({ from }) => from.z))).toEqual(new Set([372.5, 927.5]));
  expect(new Set(rails.map(({ from }) => from.y)).size).toBe(2);
  expect(new Set(rails.map(({ key }) => result.partLabels[key])).size).toBe(4);
  const scene = buildSceneModel(result, defaultCatalog);
  expect(rails.every(({ key }) => scene.profiles.some(({ partKey }) => partKey === key))).toBe(true);

  expect(result.assemblyPlan.blockers).toEqual([]);
  const steps = result.assemblyPlan.steps;
  const markings = steps.filter(({ titleKey }) => titleKey === 'assembly.railSockets');
  expect(markings).toHaveLength(2);
  for (const step of markings) {
    expect(step.hardware).toContainEqual(expect.objectContaining({ itemId: 'wspornik-drazka-koncowy-30x15', qty: 4 }));
    expect(step.instruction).toContain('372,5 mm od przedniej krawędzi');
    expect(step.instruction).toContain('927,5 mm od przedniej krawędzi');
  }
  const rear = steps.filter(({ titleKey, camera }) => titleKey === 'assembly.rail' && camera.view === 'rear');
  expect(rear).toHaveLength(2);
  expect(rear.every(({ camera }) => camera.explode[0]?.dir === '-z')).toBe(true);
});

it('w korpusie z plecami prowadzi od frontu i zaczyna od drążków w głębi', () => {
  const { project } = wardrobe();
  const { assemblyPlan } = build(project, defaultCatalog);
  expect(assemblyPlan.blockers).toEqual([]);
  const steps = assemblyPlan.steps.filter(({ titleKey }) => titleKey === 'assembly.rail');
  expect(steps).toHaveLength(4);
  expect(steps.slice(0, 2).every(({ instruction }) => instruction.includes('Wsuń drążek od frontu'))).toBe(true);
  expect(steps.slice(2).every(({ title }) => title.includes('od przodu'))).toBe(true);
  expect(steps.every(({ camera }) => camera.view === 'iso' && camera.explode[0]?.dir === '+z')).toBe(true);
});

it('pokazuje gniazda wspólnej przegrody na osobnych licach', () => {
  const { project, unit, tier } = wardrobe();
  const compartment = tier.interior;
  if (compartment.kind !== 'cell' || !compartment.insert) throw new Error('Brak komory z drążkiem');
  unit.dims.w = 1550;
  unit.fronts = [];
  tier.interior = {
    kind: 'split',
    id: `n${project.nextId++}`,
    axis: 'x',
    children: [
      compartment,
      {
        kind: 'cell',
        id: `n${project.nextId++}`,
        insert: { ...compartment.insert, id: `n${project.nextId++}` },
      },
    ],
    sizes: [{ flex: 1 }, { flex: 1 }],
    dividers: [{ id: `n${project.nextId++}`, kind: 'partition' }],
  };
  const { assemblyPlan, panels } = build(project, defaultCatalog);
  expect(assemblyPlan.blockers).toEqual([]);
  const divider = panels.find(({ role }) => role === 'partition');
  const steps = assemblyPlan.steps.filter(
    ({ titleKey, parts }) => titleKey === 'assembly.railSockets' && parts[0]?.key === divider?.key,
  );
  expect(steps).toHaveLength(2);
  for (const [index, face] of ['A', 'B'].entries()) {
    const step = steps.find(({ title }) => title.endsWith(`(lico ${face})`));
    expect(step?.hardware[0]?.qty, `gniazda lica ${face}`).toBe(4);
    expect(step?.instruction).toContain('głębokość wkrętów po obu stronach płyty');
    expect(step?.instruction).not.toContain(`lico ${index === 0 ? 'B' : 'A'}`);
  }
});
