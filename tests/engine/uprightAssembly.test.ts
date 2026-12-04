import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { diagnosticFingerprint } from '@/core/validation/acceptance';
import { presets } from '@/state/presets';

function example(key: 'r1a' | 'r1b' | 'r2' = 'r1a', ceiling = 2380) {
  const project = structuredClone(presets[key]);
  const unit = project.units[0];
  if (!unit) throw Error('Brak szafy we wzorcu');
  project.room = { ceilingH: ceiling };
  const config = {
    mode: 'upright' as const,
    leftSpace: 400,
    rightSpace: 400,
    rearSpace: 650,
    rearWorkingDepth: 600,
    toolSpace: 75,
    anchorSpace: 75,
    supportHeight: 0,
    liftOverhead: 0,
    siteReady: true,
  };
  unit.construction.assembly = config;
  return { project, unit, config, run: () => build(project, defaultCatalog) };
}

describe('montaż na stojąco', () => {
  it.each(['r1a', 'r1b', 'r2'] as const)('składa %s bez obrotu oraz bez zmian produkcyjnych', (key) => {
    const { project, run } = example(key, key === 'r2' ? 2475 : 2375);
    const original = structuredClone(project);
    if (!original.units[0]) throw Error('Brak szafy');
    delete original.units[0].construction.assembly;
    const usual = build(original, defaultCatalog),
      vertical = run();
    const { steps, blockers } = vertical.assemblyPlan;
    expect(blockers).toEqual([]);
    if (key !== 'r2') expect(usual.assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['standUp']);
    expect(steps.some((s) => s.titleKey === 'assembly.standLeft')).toBe(true);
    expect(steps.some((s) => s.action === 'flip' || s.action === 'raise' || s.action === 'lay')).toBe(false);
    expect(steps.every((s) => s.camera.pose === 'standing')).toBe(true);
    const move = steps.findIndex((s) => s.titleKey === 'assembly.moveUpright');
    expect(move).toBeGreaterThan(steps.findIndex((s) => s.titleKey === 'assembly.nailBack'));
    expect(steps.find((s) => s.titleKey === 'assembly.nailBack')?.camera.view).toBe('rear');
    expect(steps.findIndex((s) => s.action === 'fix')).toBeGreaterThan(move);
    expect(vertical.cutList).toEqual(usual.cutList);
    expect(vertical.bom).toEqual(usual.bom);
    expect(vertical.sliding).toEqual(usual.sliding);
    expect(steps.flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => p.key)).toSorted()).toEqual(
      [...vertical.panels, ...vertical.linear].map((p) => p.key).toSorted(),
    );
    const hardware = new Map<string, number>();
    for (const step of steps)
      for (const h of step.hardware) hardware.set(h.itemId, (hardware.get(h.itemId) ?? 0) + h.qty);
    expect(hardware).toEqual(new Map(vertical.bom.hardware.map((h) => [h.itemId, h.qty])));
  });
  it('wyznacza granice dla korytarza tylnego, boków, kotew i spodu rzeczywistej przegrody', () => {
    const { config, project, run } = example();
    config.rearSpace = 599;
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.upright.rear']);
    config.rearSpace = 600;
    config.leftSpace = 74;
    expect(run().assemblyPlan.blockers[0]?.message).toContain('przy boku');
    config.leftSpace = 75;
    expect(run().assemblyPlan.blockers).toEqual([]);
    project.room = { ceilingH: 2374 };
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.upright.anchorAccess']);
    project.room = { ceilingH: 2375 };
    expect(run().assemblyPlan.blockers).toEqual([]);
    config.toolSpace = 101;
    config.leftSpace = 200;
    project.room = { ceilingH: 2402 };
    expect(run().assemblyPlan.blockers[0]?.message).toMatch(/posadzka.+100 mm/u);
    config.supportHeight = 1;
    expect(run().assemblyPlan.blockers).toEqual([]);
    config.siteReady = false;
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.upright.site']);
  });
  it('kontroluje miejsce na osadzenie nadstawki również dla montażu pionowego', () => {
    const { project, config, run } = example('r2', 2424);
    config.toolSpace = 50;
    config.anchorSpace = 50;
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.liftClearance']);
    project.room = { ceilingH: 2450 };
    expect(run().assemblyPlan.blockers).toEqual([]);
    config.liftOverhead = 26;
    expect(run().assemblyPlan.blockers[0]?.message).toContain('2451 mm');
    config.liftOverhead = 25;
    expect(run().assemblyPlan.blockers).toEqual([]);
    project.room = { ceilingH: 2409 };
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['upright.height']);
  });
  it('kontroluje dojście do śruby z obu wnętrz po osadzeniu nadstawki', () => {
    const { unit, config, run } = example('r2', 2700);
    const split = unit.bodies[1]?.tiers[1]?.interior;
    if (split?.kind !== 'split' || split.axis !== 'y') throw Error('Brak półki w nadstawce prawej');
    split.sizes = [{ mm: 130 }, { flex: 1 }];
    config.toolSpace = 131;
    config.supportHeight = 50;
    expect(run().assemblyPlan.blockers[0]).toMatchObject({
      diagnosticKeys: ['assembly.upright.couple'],
      message: expect.stringMatching(/130 mm/u),
    });
    config.toolSpace = 130;
    expect(run().assemblyPlan.blockers).toEqual([]);
  });
  it('przemieszcza korpus bez pleców dopiero przy zapewnieniu stężeń', () => {
    const { unit, run } = example();
    unit.construction.back = { kind: 'none' };
    const { blockers, steps } = run().assemblyPlan;
    expect(blockers).toEqual([]);
    expect(steps.some((s) => s.titleKey === 'assembly.nailBack')).toBe(false);
    expect(steps.find((s) => s.titleKey === 'assembly.moveUpright')?.instruction).toContain('stężeń');
  });
  it('wsuwa pełne plecy HDF z prawej przed domknięciem R1a przy dokładnym prześwicie', () => {
    const { unit, config, run } = example();
    unit.construction.back = { kind: 'groove' };
    config.leftSpace = 2000;
    config.rightSpace = 1555;
    const blocked = run();
    expect(blocked.assemblyPlan.blockers[0]).toMatchObject({
      diagnosticKeys: ['assembly.upright.backSlide'],
      message: expect.stringMatching(/1556 mm.+1555 mm/u),
    });
    expect(blocked.assemblyPlan.steps).toHaveLength(0);
    // R1a: rowki kończą się 18 mm przed prawym bokiem. Arkusz ma szerokość 1574 mm.
    config.rightSpace = 1556;
    config.leftSpace = 75;
    const result = run();
    expect(result.assemblyPlan.blockers).toEqual([]);
    expect(result.cutList).toEqual(blocked.cutList);
    const steps = result.assemblyPlan.steps;
    const index = steps.findIndex((s) => s.titleKey === 'assembly.groovedBack');
    expect(index).toBeGreaterThan(0);
    expect(steps[index]).toMatchObject({
      camera: { pose: 'standing', view: 'rear', explode: [{ dir: '+x', dist: 787 }] },
    });
    expect(steps[index + 1]?.title).toContain('Zamknij korpus prawym bokiem');
    expect(steps.some((s) => s.titleKey === 'assembly.nailBack')).toBe(false);
    expect(result.bom.hardware.some((h) => h.itemId.startsWith('gwozdz'))).toBe(false);
  });
  it('prowadzi oba arkusze R1b od prawego końca rowków przed dołączeniem ich rzeczywistych podpór', () => {
    const { unit, config, run } = example('r1b');
    unit.construction.back = { kind: 'groove' };
    config.rightSpace = 2400;
    const result = run();
    expect(result.assemblyPlan.blockers).toEqual([]);
    const { steps } = result.assemblyPlan;
    const operations = steps.flatMap((s, i) => (s.titleKey === 'assembly.groovedBack' ? [i] : []));
    expect(operations).toHaveLength(2);
    const roles = operations.map((i) => {
      const key = steps[i + 1]?.parts.find((p) => p.state === 'new')?.key;
      return result.panels.find((p) => p.key === key)?.role;
    });
    expect(roles).toEqual(['partition', 'sideRight']);
    const backs = result.panels.filter((p) => p.role === 'back');
    expect(
      operations.flatMap((i) => steps[i]?.parts.filter((p) => p.state === 'new').map((p) => p.key) ?? []).toSorted(),
    ).toEqual(backs.map((p) => p.key).toSorted());
    // Obie formatki muszą przejść od zewnętrznego końca ciągłych rowków, również ta po lewej.
    for (const [j, i] of operations.entries()) {
      const key = steps[i]?.parts.find((p) => p.state === 'new')?.key;
      const sheet = backs.find((p) => p.key === key);
      if (!sheet) throw Error(`Brak arkusza ${j + 1}`);
      expect(steps[i]?.instruction).toContain(`${sheet.w - 18} mm poza prawym bokiem`);
    }
  });
  it('odrzuca niezmierzone stanowisko i wyłączone kotwy, także po akceptacji ostrzeżeń', () => {
    const { project, unit, run } = example();
    delete project.room;
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.upright.ceiling']);
    project.room = { ceilingH: 2380 };
    unit.construction.wallFixing = false;
    const warning = run().diagnostics.find((d) => d.key === 'wallFixing');
    if (!warning) throw Error('Brak ostrzeżenia o kotwach');
    project.acceptedDiagnostics = [diagnosticFingerprint(warning)];
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.upright.anchor']);
    unit.construction.assembly = { mode: 'upright' };
    expect(run().assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['assembly.upright.measure']);
  });
});
