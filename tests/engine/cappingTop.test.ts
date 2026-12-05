import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { presets } from '@/state/presets';

it.each([
  ['konfirmat-7x50', 'nailed', 'confirmat', 'B', 'assembly.frontDown'],
  ['minifix-15-m200', 'nailed', 'camBolt', 'A', 'assembly.camBench'],
  ['konfirmat-7x50', 'groove', 'confirmat', 'B', 'assembly.frontDown'],
  ['minifix-15-m200', 'groove', 'camBolt', 'A', 'assembly.camBench'],
] as const)(
  'blat RTV opiera się na bokach i ma kompletny montaż z %s przy plecach %s',
  (systemId, kind, purpose, face, benchStep) => {
    const project = structuredClone(presets.r7);
    const unit = project.units[0];
    if (!unit) throw Error('Brak szafki RTV we wzorcu.');
    unit.construction.top = 'over';
    unit.construction.back = { kind };
    unit.construction.connector = { systemId, autoSwitch: false };

    const design = build(project, defaultCatalog);
    expect(design.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(design.assemblyPlan.blockers).toEqual([]);
    const top = design.panels.find(({ role }) => role === 'top');
    const left = design.panels.find(({ role }) => role === 'sideLeft');
    const right = design.panels.find(({ role }) => role === 'sideRight');
    if (!top || !left || !right) throw Error('Brak blatu lub boków.');

    const topJoints = design.hardware.filter(
      ({ assembly }) => assembly.action === 'join' && assembly.parts[0] === top.key,
    );
    expect(new Set(topJoints.map(({ assembly }) => assembly.parts[1]))).toEqual(
      new Set([left.key, right.key, ...design.panels.filter(({ role }) => role === 'partition').map(({ key }) => key)]),
    );
    expect(top.machining.filter((hole) => hole.purpose === purpose).map((hole) => hole.face)).toEqual(
      topJoints.map(() => face),
    );
    expect(top.edges).toEqual({
      D1: unit.materials.edgeThin,
      S1: unit.materials.edgeThin,
      S2: unit.materials.edgeThin,
    });
    expect(left.edges.S1).toBeUndefined();
    expect(right.edges.S2).toBeUndefined();

    const steps = design.assemblyPlan.steps;
    expect(steps.find(({ titleKey }) => titleKey === benchStep)?.instruction).toContain('pod cofniętymi krawędziami');
    const attach = steps.find(({ parts }) => parts.some(({ key, state }) => key === top.key && state === 'new'));
    expect(attach?.camera.explode).toEqual([expect.objectContaining({ key: top.key, dir: '+y' })]);
  },
);
