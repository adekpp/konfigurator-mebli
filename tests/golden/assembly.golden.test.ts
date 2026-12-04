import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { presets } from '@/state/presets';
import { expectGolden } from './harness';

/** Czytelna lista kroków dla stolarza: etykiety, fizyczne ilości, kolejność i powtórzenia. */
it.each(['r1a', 'r1b'] as const)('porównuje kolejność montażu %s z ręcznym wzorcem', (key) => {
  const built = build(presets[key], defaultCatalog);
  expect(built.assemblyPlan.blockers).toEqual([]);
  const lines = built.assemblyPlan.steps.map((step) => {
    const label = (key: string) => built.partLabels[key] ?? key;
    const added = step.parts.filter((p) => p.state === 'new').map((p) => label(p.key));
    const fields = [step.phase, step.titleKey.replace(/^assembly\./, '')];
    if (step.repeat > 1) fields.push(`×${step.repeat}`);
    if (added.length) fields.push(`nowe: ${added.toSorted().join(', ')}`);
    if (step.phase === 'P3' || (step.phase === 'P9' && step.action === 'hang'))
      fields.push(
        `kontekst: ${step.parts
          .filter((p) => p.state === 'context')
          .map((p) => label(p.key))
          .toSorted()
          .join(', ')}`,
      );
    if (step.drilling.length)
      fields.push(
        `wiercenia: ${step.drilling
          .map((op) => `${label(op.partKey)} ×${op.holeIndices.length}`)
          .toSorted()
          .join(', ')}`,
      );
    if (step.hardware.length)
      fields.push(
        `okucia: ${step.hardware
          .map((h) => `${h.itemId} ×${h.qty}`)
          .toSorted()
          .join(', ')}`,
      );
    return fields.join(' | ');
  });
  expectGolden(key === 'r1a' ? 'R1a' : 'R1b', 'montaz.txt', `${lines.join('\n')}\n`);
});
