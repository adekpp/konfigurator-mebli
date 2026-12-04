import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DIVIDER_KINDS_BY_AXIS, type LayoutNode, type Project, type UnitType } from '@/core/model/schema';
import { findNode, iterateUnitNodes } from '@/core/model/traverse';
import { formatIssues, parseProject } from '@/core/model/validate';
import { emptyProject, r1aLikeProject, TEST_MATERIALS } from '@/core/testing/fixtures';
import { applyCommand } from './apply';
import type { EditCommand } from './commands';

/**
 * Krok losowej sekwencji: rodzaj operacji i liczby, z których interpreter wybiera cele (mebel, węzeł, front)
 * spośród elementów istniejących w bieżącym projekcie. Część komend zostanie odrzucona — to też jest testowane.
 */
interface Step {
  op: Op;
  a: number;
  b: number;
  c: number;
  d: number;
}

const OPS = [
  'addUnit',
  'removeUnit',
  'splitCell',
  'splitCell',
  'splitCell',
  'removeDivider',
  'removeDivider',
  'setSplitSizes',
  'setDivider',
  'setCellInsert',
  'setCellInsert',
  'setUnitDims',
  'setSlidingFront',
  'setLeafFillings',
  'toggleSlidingFront',
  'setPartOverride',
  'setRoom',
  'setMaterials',
] as const;
type Op = (typeof OPS)[number];

const UNIT_TYPES: readonly UnitType[] = ['wardrobe', 'builtIn', 'shelving', 'chest', 'tvUnit'];

const stepArb: fc.Arbitrary<Step> = fc.record({
  op: fc.constantFrom(...OPS),
  a: fc.nat(1000),
  b: fc.nat(1000),
  c: fc.nat(1000),
  d: fc.nat(1000),
});

function pick<T>(items: readonly T[], k: number): T | undefined {
  return items.length === 0 ? undefined : items[k % items.length];
}

/** Zamienia krok na konkretną komendę dla bieżącego projektu (albo `null`, gdy nie ma celu). */
function toCommand(project: Project, s: Step): EditCommand | null {
  const unit = pick(project.units, s.a);
  const nodes: LayoutNode[] = unit ? [...iterateUnitNodes(unit)] : [];
  const cells = nodes.filter((n) => n.kind === 'cell');
  const splits = nodes.flatMap((n) => (n.kind === 'split' ? [n] : []));
  const sliding = unit?.fronts.filter((f) => f.kind === 'sliding') ?? [];
  const tier = unit?.bodies[0]?.tiers[0];

  switch (s.op) {
    case 'addUnit':
      return {
        type: 'addUnit',
        unitType: pick(UNIT_TYPES, s.b) ?? 'wardrobe',
        dims: { w: 300 + (s.c % 3000), h: 400 + (s.d % 2500), d: 300 + ((s.c + s.d) % 500) },
        materials: TEST_MATERIALS,
        ...(s.b % 2 === 0
          ? { slidingFront: { systemId: 'test-gemini-18', leafCount: 'auto' as const, softClose: false } }
          : {}),
      };
    case 'removeUnit':
      return unit && s.b % 4 === 0 ? { type: 'removeUnit', unitId: unit.id } : null;
    case 'splitCell': {
      const cell = pick(cells, s.b);
      const axis = s.c % 2 === 0 ? 'x' : 'y';
      const kind = pick(DIVIDER_KINDS_BY_AXIS[axis], s.d) ?? 'virtual';
      return cell ? { type: 'splitCell', nodeId: cell.id, axis, count: 2 + (s.d % 3), dividerKind: kind } : null;
    }
    case 'removeDivider': {
      const split = pick(splits, s.b);
      return split ? { type: 'removeDivider', nodeId: split.id, index: s.c % (split.dividers.length + 1) } : null;
    }
    case 'setSplitSizes': {
      const split = pick(splits, s.b);
      if (!split) return null;
      const sizes = split.children.map((_, i) =>
        (s.c >> i) & 1 ? { mm: 100 + ((s.d * (i + 1)) % 900) } : { flex: 1 + ((s.d + i) % 5) },
      );
      return { type: 'setSplitSizes', nodeId: split.id, sizes };
    }
    case 'setDivider': {
      const split = pick(splits, s.b);
      if (!split) return null;
      const kinds = DIVIDER_KINDS_BY_AXIS[split.axis];
      const variant = s.d % 5;
      return {
        type: 'setDivider',
        nodeId: split.id,
        index: s.c % (split.dividers.length + 1),
        patch:
          variant === 0
            ? { kind: pick(kinds, s.a) ?? 'virtual' }
            : variant === 1
              ? { boardId: s.a % 2 ? 'test-plyta-25' : null }
              : variant === 2
                ? { setback: s.a % 2 ? s.a % 300 : null }
                : variant === 3
                  ? { anchor: { to: 'slidingOverlap', index: s.a % 3 } }
                  : { anchor: null },
      };
    }
    case 'setCellInsert': {
      const cell = pick(cells, s.b);
      if (!cell) return null;
      const variant = s.c % 4;
      return {
        type: 'setCellInsert',
        nodeId: cell.id,
        insert:
          variant === 0
            ? null
            : variant === 1
              ? { kind: 'rail', systemId: 'test-drazek-owalny' }
              : variant === 2
                ? {
                    kind: 'drawers',
                    placement: s.d % 2 ? 'internal' : 'external',
                    systemId: 'test-h45',
                    nl: s.d % 3 ? 'auto' : 450,
                    items: Array.from({ length: 1 + (s.d % 4) }, (_, i) => ({
                      height: i % 2 ? { mm: 150 } : { flex: 1 },
                    })),
                    spacer: 'auto',
                  }
                : { kind: 'lift', systemId: 'test-winda', params: { load: 8 } },
      };
    }
    case 'setUnitDims':
      return unit ? { type: 'setUnitDims', unitId: unit.id, dims: { w: 400 + (s.b % 4000) } } : null;
    case 'setSlidingFront': {
      const front = pick(sliding, s.b);
      return front
        ? { type: 'setSlidingFront', frontId: front.id, patch: { leafCount: s.c % 3 ? 2 + (s.c % 4) : 'auto' } }
        : null;
    }
    case 'setLeafFillings': {
      const front = pick(sliding, s.b);
      if (!front) return null;
      const fillings = Array.from({ length: s.c % 4 }, (_, i) => ({
        kind: i % 2 ? ('mirror' as const) : ('board' as const),
        height: { flex: 1 + i },
      }));
      return { type: 'setLeafFillings', frontId: front.id, leafIndex: s.d % 4, fillings };
    }
    case 'toggleSlidingFront': {
      const front = pick(sliding, s.b);
      if (front) return { type: 'removeFront', frontId: front.id };
      return unit && tier
        ? {
            type: 'addSlidingFront',
            unitId: unit.id,
            tierId: tier.id,
            front: { systemId: 'test-gemini-18', leafCount: 'auto', softClose: s.c % 2 === 0 },
          }
        : null;
    }
    case 'setPartOverride':
      return unit
        ? {
            type: 'setPartOverride',
            unitId: unit.id,
            partKey: `${unit.id}/part:${s.b % 3}`,
            override: s.c % 3 ? { edges: { D1: s.d % 2 ? null : 'test-abs-22x2' } } : null,
          }
        : null;
    case 'setRoom':
      return { type: 'setRoom', ceilingH: s.b % 3 ? 2400 + (s.b % 400) : null };
    case 'setMaterials':
      return unit
        ? {
            type: 'setMaterials',
            unitId: unit.id,
            materials: { ...TEST_MATERIALS, ...(s.b % 2 ? { shelves: 'test-plyta-25' } : {}) },
          }
        : null;
  }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

interface RunStats {
  readonly accepted: number;
  readonly refused: number;
}

/** Wykonuje sekwencję, sprawdzając po każdym kroku schemat, niezmienność wejścia i monotoniczność `nextId`. */
function runSequence(start: Project, steps: readonly Step[]): { project: Project; stats: RunStats } {
  let project = deepFreeze(start);
  let accepted = 0;
  let refused = 0;
  for (const s of steps) {
    const command = toCommand(project, s);
    if (!command) continue;
    const result = applyCommand(project, command);
    if (!result.ok) {
      refused++;
      continue;
    }
    accepted++;
    const check = parseProject(result.project);
    if (!check.ok) {
      throw new Error(
        `komenda ${JSON.stringify(command)} dała niepoprawny projekt:\n${formatIssues(check.issues).join('\n')}`,
      );
    }
    expect(result.project.nextId).toBeGreaterThanOrEqual(project.nextId);
    project = deepFreeze(result.project);
  }
  return { project, stats: { accepted, refused } };
}

const starts = fc.constantFrom(emptyProject, r1aLikeProject);
const sequences = fc.array(stepArb, { minLength: 1, maxLength: 40 });

describe('komendy edycji — własności', () => {
  it('losowe sekwencje komend dają projekty przechodzące walidację schematu (bez modyfikacji wejścia)', () => {
    fc.assert(
      fc.property(starts, sequences, (start, steps) => {
        runSequence(start(), steps);
      }),
    );
  });

  it('wynik jest deterministyczny i przechodzi przez JSON bez zmian', () => {
    fc.assert(
      fc.property(starts, sequences, (start, steps) => {
        const first = runSequence(start(), steps).project;
        const second = runSequence(start(), steps).project;
        expect(second).toStrictEqual(first);
        const reparsed = parseProject(JSON.parse(JSON.stringify(first)));
        expect(reparsed.ok && reparsed.value).toStrictEqual(first);
      }),
    );
  });

  it('podział komórki na dwie i usunięcie dzielnika przywraca komórkę (z wyposażeniem)', () => {
    fc.assert(
      fc.property(sequences, fc.nat(1000), fc.boolean(), (steps, k, vertical) => {
        const { project } = runSequence(r1aLikeProject(), steps);
        const unit = project.units[0];
        const cells = unit ? [...iterateUnitNodes(unit)].filter((n) => n.kind === 'cell') : [];
        const cell = pick(cells, k);
        if (!cell) return;
        const axis = vertical ? 'x' : 'y';
        const split = applyCommand(project, {
          type: 'splitCell',
          nodeId: cell.id,
          axis,
          count: 2,
          dividerKind: axis === 'x' ? 'partition' : 'adjShelf',
        });
        if (!split.ok) return; // np. zbyt głębokie drzewo
        const merged = applyCommand(split.project, { type: 'removeDivider', nodeId: cell.id, index: 0 });
        expect(merged.ok && findNode(merged.project, cell.id)?.node).toStrictEqual(cell);
      }),
    );
  });

  it('sekwencje wykonują zarówno komendy przyjęte, jak i odrzucone (pokrycie generatora)', () => {
    let accepted = 0;
    let refused = 0;
    fc.assert(
      fc.property(sequences, (steps) => {
        const stats = runSequence(r1aLikeProject(), steps).stats;
        accepted += stats.accepted;
        refused += stats.refused;
      }),
      { numRuns: 50, seed: 42 },
    );
    expect(accepted).toBeGreaterThan(200);
    expect(refused).toBeGreaterThan(10);
  });
});
