import fc from 'fast-check';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { buildAssemblyPlan } from '@/core/assembly/plan';
import { applyCommand } from '@/core/edit/apply';
import { type BuildResult, build } from '@/core/engine/build';
import type { HardwarePlacement } from '@/core/engine/types';
import { diagnosticFingerprint } from '@/core/validation/acceptance';
import { presets } from '@/state/presets';

function jointId(itemId: string, keys: readonly string[]) {
  return JSON.stringify([itemId, ...keys.toSorted()]);
}

function checkPlan(built: BuildResult) {
  const { steps, blockers } = built.assemblyPlan;
  expect(blockers).toEqual([]);
  expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
  const parts = [...built.panels, ...built.linear].map((p) => p.key);
  const newParts = steps.flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => p.key));
  expect(newParts.toSorted()).toEqual(parts.toSorted());
  const joints = Map.groupBy(built.hardware, (p) => jointId(p.itemId, p.assembly.parts));
  const usedJoints = new Set<string>();
  const used = new Map<string, number>();
  const installed = new Set<string>();
  const done = new Map<string, string>();
  const lastPhase = new Map<string, number>();
  const allHoles: string[] = [];
  const lastDrillingStage = new Map<string, number>();
  for (const step of steps) {
    const phase = Number(step.phase.slice(1));
    expect(phase).toBeGreaterThanOrEqual(lastPhase.get(step.unitId) ?? 0);
    for (const prerequisite of step.dependsOn) expect(done.get(prerequisite)).toBe(step.unitId);
    if (lastPhase.has(step.unitId)) expect(step.dependsOn.length).toBeGreaterThan(0);
    done.set(step.id, step.unitId);
    lastPhase.set(step.unitId, phase);
    for (const key of step.camera.focus) expect(parts).toContain(key);
    for (const move of step.camera.explode) {
      expect(step.parts).toContainEqual({ key: move.key, state: 'new' });
      expect(move.dist).toBeGreaterThan(0);
    }
    for (const p of step.parts) {
      expect(parts).toContain(p.key);
      expect(p.key.split('/')[0]).toBe(step.unitId);
      if (p.state === 'new') installed.add(p.key);
    }
    for (const group of step.drilling) {
      expect(step.phase).toBe('P1');
      const panel = built.panels.find((p) => p.key === group.partKey);
      for (const index of group.holeIndices) {
        const hole = panel?.machining[index];
        if (!hole) throw new Error(`Brak otworu ${group.partKey}[${index}]`);
        const stage = hole.face === 'A' || hole.face === 'B' ? 0 : 1;
        if (stage < (lastDrillingStage.get(step.unitId) ?? 0)) throw new Error('Wiercenie lica po wierceniu krawędzi.');
        lastDrillingStage.set(step.unitId, stage);
        allHoles.push(JSON.stringify([group.partKey, index]));
      }
    }
    for (const h of step.hardware) {
      const placements: HardwarePlacement[] = [];
      for (const joint of h.joints) {
        const key = jointId(h.itemId, joint);
        expect(usedJoints.has(key)).toBe(false);
        usedJoints.add(key);
        const original = joints.get(key);
        if (!original) throw new Error(`Okucie bez odpowiadającego rozmieszczenia: ${key}`);
        placements.push(...original);
        for (const p of original) {
          const action = p.assembly.action;
          if (action === 'join') {
            expect(joint).toHaveLength(2);
            for (const endpoint of joint)
              expect(installed.has(endpoint), `Nieosadzona formatka: ${endpoint}`).toBe(true);
            expect(step.parts.some((p) => p.state === 'new' && joint.includes(p.key))).toBe(true);
            expect(step.phase).toBe(joint.some((k) => k.includes('/plinth:')) ? 'P6' : 'P4');
          } else if (action === 'rail') {
            if (h.itemId === 'wspornik-drazka-koncowy-30x15') {
              expect(step.phase).toBe('P3');
              expect(joint).toHaveLength(2);
              expect(step.parts).toContainEqual({ key: joint[1], state: 'context' });
            } else expect(step.phase).toBe('P8');
          } else {
            const phaseFor = {
              leaf: 'P2',
              shelf: 'P8',
              back: 'P5',
              track: 'P9',
              anchor: 'P7',
              finish: 'P11',
              drawerBox: 'P2',
              drawerBottom: 'P2',
              drawerRunner: 'P8',
            };
            expect(step.phase).toBe(phaseFor[action]);
          }
        }
      }
      expect(h.qty).toBe(placements.length);
      used.set(h.itemId, (used.get(h.itemId) ?? 0) + h.qty);
    }
  }
  expect(usedJoints.size).toBe(joints.size);
  expect(used).toEqual(new Map(built.bom.hardware.map((row) => [row.itemId, row.qty])));
  const expectedHoles = built.panels.flatMap((panel) =>
    panel.machining.flatMap((hole, index) => (hole.by === 'diy' ? [JSON.stringify([panel.key, index])] : [])),
  );
  expect(allHoles.toSorted()).toEqual(expectedHoles.toSorted());
}

it('zachowuje wszystkie części, styki, ilości BOM i otwory po zmianach wymiarów i konfiguracji szafy', () => {
  fc.assert(
    fc.property(
      fc.constantFrom('r1a' as const, 'r1b' as const),
      fc.integer({ min: -50, max: 50 }),
      fc.integer({ min: 2070, max: 2300 }),
      fc.integer({ min: 605, max: 680 }),
      fc.boolean(),
      fc.boolean(),
      (fixture, dw, height, depth, wallFixing, softClose) => {
        const project = structuredClone(presets[fixture]);
        project.room = { ceilingH: 2600 };
        const unit = project.units[0];
        if (!unit) throw new Error('Brak szafy w projekcie wejściowym');
        unit.dims = { w: unit.dims.w + dw, h: height, d: depth };
        unit.construction.wallFixing = wallFixing;
        const door = unit.fronts[0];
        if (door?.kind === 'sliding') door.softClose = softClose;
        checkPlan(build(project, defaultCatalog));
      },
    ),
    { numRuns: 35 },
  );
});

it('odróżnia szafę bez drzwi od osobnej szafy przesuwnej, również gdy jedno stawianie jest niemożliwe', () => {
  const empty = presets.empty;
  const unit = empty.units[0];
  if (!unit) throw new Error('Brak szafy w projekcie wejściowym');
  const added = applyCommand(empty, {
    type: 'addUnit',
    unitType: 'wardrobe',
    dims: { h: 2050, d: 650, w: 1600 },
    construction: unit.construction,
    materials: unit.materials,
    slidingFront: { systemId: 'sevroll-gemini-18-oaza', leafCount: 2, softClose: true },
  });
  if (!added.ok) throw new Error('Nie udało się dodać drugiej szafy');
  const together = build(added.project, defaultCatalog);
  checkPlan(together);
  const ownSteps = together.assemblyPlan.steps.filter((step) => step.unitId === unit.id);
  expect(ownSteps.some((s) => s.phase === 'P2' || s.phase === 'P9' || s.phase === 'P10')).toBe(false);
  const otherSteps = together.assemblyPlan.steps.filter((s) => s.unitId !== unit.id);
  expect(otherSteps.some((s) => s.phase === 'P9')).toBe(true);
  const low = build({ ...added.project, room: { ceilingH: 2350 } }, defaultCatalog);
  expect(low.assemblyPlan.blockers).toMatchObject([{ unitId: unit.id, reason: 'standUp' }]);
  expect(low.assemblyPlan.steps).toEqual(otherSteps);
  const ceiling = low.diagnostics.find((d) => d.ruleId === 'standUp');
  if (!ceiling) throw new Error('Brak diagnostyki stawiania');
  const accepted = build(
    { ...added.project, room: { ceilingH: 2350 }, acceptedDiagnostics: [diagnosticFingerprint(ceiling)] },
    defaultCatalog,
  );
  expect(accepted.assemblyPlan).toEqual(low.assemblyPlan);
});

it.each([presets.r1a, presets.r1b])(
  'ustawia korpus przed torami, potem wiesza skrzydła tylne przed przednimi: $name',
  (project) => {
    const result = build(project, defaultCatalog);
    const { steps } = result.assemblyPlan;
    const flip = steps.findIndex((s) => s.phase === 'P5' && s.action === 'flip');
    const square = steps.findIndex((s) => s.action === 'square');
    const nails = steps.findIndex((s) => s.action === 'nail');
    const raise = steps.findIndex((s) => s.action === 'raise');
    const level = steps.findIndex((s) => s.action === 'level');
    const anchor = steps.findIndex((s) => s.phase === 'P7');
    expect(flip).toBeGreaterThan(-1);
    expect(square).toBeGreaterThan(flip);
    expect(nails).toBeGreaterThan(square);
    expect(raise).toBeGreaterThan(nails);
    expect(steps[raise]?.warnings).toContain('twoPersons');
    expect(level).toBeGreaterThan(raise);
    expect(anchor).toBeGreaterThan(level);
    for (const front of result.sliding) {
      const locate = (part: string) => steps.findIndex((s) => s.parts.some((p) => p.key === part && p.state === 'new'));
      const upper = locate(`${front.partPrefix}/TG`);
      const lower = locate(`${front.partPrefix}/TD`);
      expect(steps[upper]?.phase).toBe('P9');
      expect(steps[lower]?.phase).toBe('P9');
      expect(steps[upper]?.warnings).toContain('twoPersons');
      expect(steps[lower]?.warnings).toContain('twoPersons');
      expect(upper).toBeGreaterThan(anchor);
      expect(lower).toBeGreaterThan(upper);
      const order = front.leaves.map((leaf) => {
        const hung = steps.findIndex((s) => s.action === 'hang' && s.parts.some((p) => p.key === leaf.fillingKey));
        expect(hung).toBeGreaterThan(lower);
        return { channel: leaf.channel, hung };
      });
      for (const rear of order.filter((l) => l.channel === 0))
        for (const fore of order.filter((l) => l.channel > 0)) expect(rear.hung).toBeLessThan(fore.hung);
    }
  },
);

it('oddziela montaż skrzydła w innym dekorze i zachowuje kolejność torów', () => {
  const project = presets.r1b;
  const front = project.units[0]?.fronts[0];
  if (!front) throw new Error('Brak frontu we wzorcu');
  const edit = applyCommand(project, {
    type: 'setLeafFillings',
    frontId: front.id,
    leafIndex: 1,
    fillings: [{ kind: 'board', materialId: 'egger-h1145-st10-18', height: { flex: 1 } }],
  });
  if (!edit.ok) throw new Error('Nie udało się zmienić dekoru');
  const result = build(edit.project, defaultCatalog);
  checkPlan(result);
  const batches = result.assemblyPlan.steps.filter((step) => step.phase === 'P2');
  expect(batches.map((s) => s.repeat).toSorted()).toEqual([1, 2]);
  for (const batch of batches) {
    const keys = batch.parts.filter((p) => p.state === 'new').map((p) => p.key);
    const materials = result.panels
      .filter((p) => p.role === 'slidingFilling' && keys.includes(p.key))
      .map((p) => p.boardId);
    expect(new Set(materials).size).toBe(1);
    expect(materials.length).toBe(batch.repeat);
  }
});

it('montuje podporę środkową długiego drążka przy osadzaniu, a gniazda końcowe na płaskich bokach', () => {
  const project = presets.empty;
  const tier = project.units[0]?.bodies[0]?.tiers[0];
  if (!tier) throw new Error('Brak poziomu szafy');
  const edit = applyCommand(project, {
    type: 'setCellInsert',
    nodeId: tier.interior.id,
    insert: { kind: 'rail', systemId: 'drazek-owalny-30x15' },
  });
  if (!edit.ok) throw new Error('Nie udało się wstawić drążka');
  const result = build(edit.project, defaultCatalog);
  checkPlan(result);
  const install = result.assemblyPlan.steps.find((s) =>
    s.hardware.some((h) => h.itemId === 'podpora-drazka-srodkowa-hettich-41'),
  );
  expect(install?.phase).toBe('P8');
  expect(install?.parts.some((p) => p.state === 'new' && result.partLabels[p.key] === 'SZ1-DR1')).toBe(true);
});

it('przygotowuje wiercenia DIY tylko dla otworów pozostających po usługach hurtowni', () => {
  const project = presets.r1a;
  const result = build(project, defaultCatalog);
  const side = result.panels.find((p) => p.role === 'sideLeft');
  if (!side?.machining.length) throw new Error('Brak otworów boku we wzorcu');
  const panels = result.panels.map((panel) =>
    panel.key === side.key
      ? { ...panel, machining: panel.machining.map((h, i) => (i % 2 === 0 ? { ...h, by: 'service' as const } : h)) }
      : panel,
  );
  const assemblyPlan = buildAssemblyPlan(project, defaultCatalog, { ...result, panels }, result.partLabels);
  checkPlan({ ...result, panels, assemblyPlan });
});

it('zachowuje identyfikatory kroków i zależności po zmianie wymiaru bez zmiany układu', () => {
  const project = presets.r1a;
  const unit = project.units[0];
  if (!unit) throw new Error('Brak szafy we wzorcu');
  const resized = applyCommand(project, { type: 'setUnitDims', unitId: unit.id, dims: { h: unit.dims.h - 20 } });
  if (!resized.ok) throw new Error('Nie udało się zmienić wysokości');
  const before = build(project, defaultCatalog).assemblyPlan;
  const after = build(resized.project, defaultCatalog).assemblyPlan;
  expect(after.blockers).toEqual([]);
  expect(after.steps.map((s) => [s.id, s.dependsOn])).toEqual(before.steps.map((s) => [s.id, s.dependsOn]));
});

it('zatrzymuje obrót szerokiej szafy z boku na front mimo miejsca wystarczającego dla końcowego postawienia', () => {
  const project = structuredClone(presets.r1b);
  const unit = project.units[0];
  if (!unit) throw new Error('Brak szafy we wzorcu');
  unit.dims.w = 2450;
  expect(Math.hypot(unit.dims.h, unit.dims.d) + 25).toBeLessThan(2500);
  expect(Math.hypot(unit.dims.w, unit.dims.d)).toBeGreaterThan(2500);
  const result = build(project, defaultCatalog);
  expect(result.assemblyPlan.blockers).toMatchObject([
    { unitId: unit.id, reason: 'standUp', diagnosticKeys: ['assembly.turnClearance'] },
  ]);
  expect(result.assemblyPlan.steps).toEqual([]);
});

it('zachowuje fizyczną kolejność montażu torów niezależnie od kolejności odcinków w zestawieniu produkcyjnym', () => {
  const project = presets.r1a;
  const result = build(project, defaultCatalog);
  const plan = buildAssemblyPlan(
    project,
    defaultCatalog,
    { ...result, linear: result.linear.toReversed() },
    result.partLabels,
  );
  expect(plan.blockers).toEqual([]);
  expect(
    plan.steps
      .filter((s) => s.phase === 'P9')
      .flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => result.partLabels[p.key])),
  ).toEqual(['SZ1-TG', 'SZ1-TD']);
});

it('zamyka każdy styk korpusu R1b przy dołożeniu drugiej płyty i przybija obie części pleców do PZ1', () => {
  const result = build(presets.r1b, defaultCatalog);
  const label = (key: string) => result.partLabels[key]?.replace(/^SZ1-/, '');
  const expected: Record<string, string[]> = {
    WD: ['BL'],
    WG: ['BL'],
    'K1-PS1': ['BL'],
    PZ1: ['K1-PS1', 'WD', 'WG'],
    PZ2: ['WD', 'WG'],
    'K3-PS1': ['PZ2'],
    BP: ['K3-PS1', 'WD', 'WG'],
    PL1: ['BL', 'PZ1', 'WD', 'WG'],
    PL2: ['BP', 'PZ1', 'PZ2', 'WD', 'WG'],
  };
  for (const [incoming, supports] of Object.entries(expected)) {
    const step = result.assemblyPlan.steps.find((s) =>
      s.parts.some((p) => p.state === 'new' && label(p.key) === incoming),
    );
    const joints = step?.hardware.flatMap((h) =>
      h.joints.map((joint) => joint.map(label).filter((l) => l !== incoming)),
    );
    expect(joints?.flat().toSorted(), incoming).toEqual(supports.toSorted());
  }
});
