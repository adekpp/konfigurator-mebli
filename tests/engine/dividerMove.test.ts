import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { applyCommands } from '@/core/edit/apply';
import { dividerMoveRejection, dividerMoveTarget, moveDivider } from '@/core/edit/dividerMove';
import { build } from '@/core/engine/build';
import { decodeProjectJson } from '@/core/model/file';
import type { Project } from '@/core/model/schema';

function fixture(): Project {
  const file = new URL('../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url);
  const loaded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!loaded.ok) throw new Error('Nie można odczytać wzorca R1a.');
  return loaded.project;
}

function partitionMove(project: Project, position: 'narrow' | 'small') {
  const design = build(project, defaultCatalog);
  const interior = design.interiors[0];
  const front = design.sliding[0];
  const partition = interior?.dividers.find(({ kind }) => kind === 'partition');
  if (!interior || !front || !partition) throw new Error('Brakuje głównej przegrody we wzorcu.');
  const target = dividerMoveTarget(project, interior, partition, front.overlapCentres);
  if (!target) throw new Error('Nie można przesuwać przegrody.');
  const move = moveDivider(target, position === 'narrow' ? target.min : target.position - 32);
  if (!move) throw new Error('Ruch powinien zmieścić się w bezpośrednim sąsiedztwie przegrody.');
  return { design, move };
}

describe('sprawdzanie przesunięcia dzielnika przed zapisem (#29)', () => {
  it('odrzuca ruch, po którym komora mieści się na osi, ale drążek nie mieści się w komorze', () => {
    const project = fixture();
    const { design, move } = partitionMove(project, 'narrow');
    expect(move.before).toBeGreaterThan(0);
    expect(design.diagnostics).not.toContainEqual(expect.objectContaining({ ruleId: 'layout.railDimensions' }));

    const reason = dividerMoveRejection(project, defaultCatalog, design.diagnostics, move.commands);
    expect(reason).toMatchObject({ diagnostic: { ruleId: 'layout.railDimensions', severity: 'error' } });
    expect(build(project, defaultCatalog)).toEqual(design);
  });

  it('dopuszcza zmianę, która dodaje ostrzeżenie o przesunięciu względem zakładki', () => {
    const project = fixture();
    const { design, move } = partitionMove(project, 'small');
    expect(dividerMoveRejection(project, defaultCatalog, design.diagnostics, move.commands)).toBeUndefined();
    const edited = applyCommands(project, move.commands);
    if (!edited.ok) throw new Error(edited.refusal.code);
    expect(build(edited.project, defaultCatalog).diagnostics).toContainEqual(
      expect.objectContaining({ ruleId: 'partition.underOverlap', severity: 'warning' }),
    );
  });

  it('dopuszcza zmianę niezależną od istniejącego błędu zagnieżdżonej komory', () => {
    const initial = fixture();
    const root = initial.units[0]?.bodies[0]?.tiers[0]?.interior;
    const right = root?.kind === 'split' ? root.children[1] : undefined;
    if (right?.kind !== 'split') throw new Error('Brakuje podziału prawej kolumny.');
    const failed = applyCommands(initial, [
      { type: 'setSplitSizes', nodeId: right.id, sizes: right.sizes.map(() => ({ mm: 1000 })) },
    ]);
    if (!failed.ok) throw new Error(failed.refusal.code);

    const { project } = failed;
    const { design, move } = partitionMove(project, 'small');
    expect(design.diagnostics).toContainEqual(
      expect.objectContaining({ ruleId: 'layout.split', severity: 'error', targets: { nodes: [right.id] } }),
    );
    expect(dividerMoveRejection(project, defaultCatalog, design.diagnostics, move.commands)).toBeUndefined();
  });
});
