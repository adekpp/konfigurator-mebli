import type { Catalog } from '@/core/catalog/types';
import { build } from '@/core/engine/build';
import { solveSplitAxis } from '@/core/engine/layout/axis';
import type { InteriorDivider } from '@/core/engine/layout/solve';
import type { Diagnostic, InteriorLayout } from '@/core/engine/types';
import { MAX_FLEX, type Project, type Size, type SplitNode } from '@/core/model/schema';
import { findNode } from '@/core/model/traverse';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';
import { applyCommands } from './apply';
import type { EditCommand, EditRefusal } from './commands';

export function dividerCentre({ bounds, axis }: InteriorDivider): number {
  return (bounds.min[axis] + bounds.max[axis]) / 2;
}

interface MoveTarget {
  readonly split: SplitNode;
  readonly index: number;
  readonly position: number;
  readonly min: number;
  readonly max: number;
  readonly origin: number;
  readonly end: number;
  readonly precision: Project['cuttingService']['precision'];
  readonly lengths: readonly number[];
  readonly guides: readonly { index: number; position: number }[];
  readonly dividers: readonly { thickness: number; center?: number }[];
}

export function dividerMoveTarget(
  project: Project,
  layout: InteriorLayout,
  divider: InteriorDivider,
  overlaps: readonly number[],
): MoveTarget | undefined {
  const found = findNode(project, divider.nodeId);
  const parent = layout.nodes.find(({ id }) => id === divider.nodeId);
  if (found?.node.kind !== 'split' || !parent) return;
  const split = found.node;
  const index = split.dividers.findIndex(({ id }) => id === divider.id);
  if (index < 0) return;
  const { axis, bounds } = divider;
  const children = split.children.map(({ id }) => layout.nodes.find((node) => node.id === id));
  const before = children[index];
  const after = children[index + 1];
  if (!before || !after || children.some((child) => !child)) return;
  const precision = project.cuttingService.precision;
  const half = (bounds.max[axis] - bounds.min[axis]) / 2;
  const min = before.bounds.min[axis] + half + precision;
  const max = after.bounds.max[axis] - half - precision;
  if (min >= max) return;
  const occupied = new Set(
    split.dividers.flatMap(({ id, anchor }) => (id !== divider.id && anchor ? [anchor.index] : [])),
  );
  const guides =
    found.path.length === 0 && divider.kind === 'partition'
      ? overlaps.flatMap((position, index) =>
          occupied.has(index) || position < min || position > max ? [] : [{ index, position }],
        )
      : [];
  return {
    split,
    index,
    position: dividerCentre(divider),
    min,
    max,
    origin: parent.bounds.min[axis],
    end: parent.bounds.max[axis],
    precision,
    lengths: children.map((child) => (child ? child.bounds.max[axis] - child.bounds.min[axis] : 0)),
    guides,
    dividers: split.dividers.map(({ id, anchor }) => {
      const solved = layout.dividers.find((item) => item.id === id);
      const thickness = solved ? solved.bounds.max[axis] - solved.bounds.min[axis] : 0;
      const center = anchor && overlaps[anchor.index];
      return center === undefined ? { thickness } : { thickness, center };
    }),
  };
}

interface DividerMove {
  readonly position: number;
  readonly before: number;
  readonly after: number;
  readonly commands: readonly EditCommand[];
}

export function sizesForExtents(
  sizes: readonly Size[],
  lengths: readonly number[],
  first: number,
  last: number,
): Size[] {
  const scale = Math.max(1, ...lengths.slice(first, last + 1)) / MAX_FLEX;
  return sizes.map((size, i) => {
    const length = lengths[i];
    if (i < first || i > last || length === undefined || length <= 0) return size;
    return 'mm' in size ? { mm: length } : { flex: length / scale };
  });
}

export function moveDivider(target: MoveTarget, position: number, anchorIndex?: number): DividerMove | undefined {
  const { index, split, origin, end, precision, min, max } = target;
  const guide = target.guides.find(({ index }) => index === anchorIndex);
  const next = guide?.position ?? Math.max(min, Math.min(max, position));
  const oldAnchor = split.dividers[index]?.anchor?.index;
  if (!Number.isFinite(next) || (Math.abs(next - target.position) < EPS && oldAnchor === guide?.index)) return;

  const dividers = target.dividers.map((divider, i) => {
    if (i !== index) return divider;
    return guide ? { thickness: divider.thickness, center: guide.position } : { thickness: divider.thickness };
  });
  let first = index;
  let last = index + 1;
  while (first > 0 && dividers[first - 1]?.center === undefined) first--;
  while (last < dividers.length && dividers[last]?.center === undefined) last++;

  const delta = next - target.position;
  const lengths = target.lengths.map((length, i) => {
    if (i === index) return length + delta;
    if (i === index + 1) return length - delta;
    return length;
  });
  const sizes = sizesForExtents(split.sizes, lengths, first, last);
  const solved = solveSplitAxis({ start: origin, end, precision, sizes, dividers });
  if (!solved.ok) return;
  const left = solved.children[index];
  const right = solved.children[index + 1];
  if (!left || !right) return;

  const commands: EditCommand[] = [{ type: 'setSplitSizes', nodeId: split.id, sizes }];
  if (oldAnchor !== guide?.index) {
    commands.push({
      type: 'setDivider',
      nodeId: split.id,
      index,
      patch: { anchor: guide ? { to: 'slidingOverlap', index: guide.index } : null },
    });
  }
  return {
    position: (left.end + right.start) / 2,
    before: left.end - left.start,
    after: right.end - right.start,
    commands,
  };
}

export function snapDivider(
  target: MoveTarget,
  position: number,
  tolerance: number,
  levels: readonly (readonly number[])[],
  free: boolean,
) {
  if (free) return moveDivider(target, target.position + q(position - target.position, target.precision));
  const overlap = target.guides.reduce<(typeof target.guides)[number] | undefined>((best, guide) => {
    const distance = Math.abs(guide.position - position);
    return distance <= tolerance && (!best || distance < Math.abs(best.position - position)) ? guide : best;
  }, undefined);
  if (overlap) return moveDivider(target, overlap.position, overlap.index);
  for (const group of levels) {
    const nearest = group.reduce((best, level) => {
      return level >= target.min && level <= target.max && Math.abs(level - position) < Math.abs(best - position)
        ? level
        : best;
    }, Number.POSITIVE_INFINITY);
    if (Math.abs(nearest - position) <= tolerance) return moveDivider(target, nearest);
  }
  return moveDivider(target, Math.round(position));
}

type DividerMoveRejection = { readonly refusal: EditRefusal } | { readonly diagnostic: Diagnostic };

function layoutErrorKey(diagnostic: Diagnostic): string | undefined {
  if (diagnostic.severity !== 'error' || !diagnostic.ruleId.startsWith('layout.')) return undefined;
  return JSON.stringify([
    diagnostic.ruleId,
    [...(diagnostic.targets.nodes ?? [])].sort(),
    [...(diagnostic.targets.parts ?? [])].sort(),
    Object.entries(diagnostic.params).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  ]);
}

/** Sam podgląd ruchu rozwiązuje jedną oś. Przed zapisem sprawdzamy też komory zagnieżdżone i wkłady. */
export function dividerMoveRejection(
  project: Project,
  catalog: Catalog,
  baseline: readonly Diagnostic[],
  commands: readonly EditCommand[],
): DividerMoveRejection | undefined {
  const change = applyCommands(project, commands);
  if (!change.ok) return { refusal: change.refusal };

  const existing = new Map<string, number>();
  for (const diagnostic of baseline) {
    const key = layoutErrorKey(diagnostic);
    if (key !== undefined) existing.set(key, (existing.get(key) ?? 0) + 1);
  }
  for (const diagnostic of build(change.project, catalog).diagnostics) {
    const key = layoutErrorKey(diagnostic);
    if (key === undefined) continue;
    const count = existing.get(key) ?? 0;
    if (count === 0) return { diagnostic };
    existing.set(key, count - 1);
  }
}
