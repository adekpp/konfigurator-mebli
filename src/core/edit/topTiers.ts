import { solveModuleSpans } from '@/core/engine/layout/modules';
import { solveNiche } from '@/core/engine/layout/niche';
import type { Precision } from '@/core/model/cuttingService';
import { createIdAllocator } from '@/core/model/ids';
import {
  type Body,
  DimsSchema,
  type FurnitureUnit,
  MAX_TIERS,
  MAX_UNIT_HEIGHT,
  MIN_UNIT_HEIGHT,
  type Project,
  type Tier,
} from '@/core/model/schema';
import { findUnitIndex, iterateNodes, replaceAt, updateUnit } from '@/core/model/traverse';
import { q } from '@/core/numeric/round';
import { approxEq } from '@/core/numeric/tolerance';
import { withoutRemovedTargets } from '@/core/validation/acceptance';
import type { ApplyResult, EditCommand, EditRefusal, EditRefusalCode } from './commands';
import { omit } from './internal';

type TopTierCommand = Extract<EditCommand, { type: 'addTopTier' | 'removeTier' }>;
type Change = { type: 'addTopTier'; height: number; mode: 'keep' | 'grow' } | { type: 'removeTier'; tierId: string };
type Refused = { ok: false; refusal: EditRefusal };
type HeightResult = { ok: true; totalHeight: number; keptHeight?: true };
type Preview = HeightResult | Refused;
type Plan = (HeightResult & { bodies: Body[]; bodyIndex: number; removed?: Tier }) | Refused;

function refuse(code: EditRefusalCode, params: EditRefusal['params'] = {}): Refused {
  return { ok: false, refusal: { code, params } };
}

function tierHeights(tiers: Tier[], extent: number, precision: Precision) {
  const spans = solveModuleSpans(
    tiers.map((tier) => tier.height),
    extent,
    precision,
  );
  if (!spans.ok) return;
  const heights = spans.children.map(({ start, end }) => end - start);
  return heights.every((h) => approxEq(q(h, precision), h)) ? heights : undefined;
}

/** Udziały przelicza ten sam solver co rysunek. Przy samych stałych wymiarach różnicę przejmuje sąsiedni poziom. */
function fitTiers(tiers: Tier[], extent: number, precision: Precision, neighbour: number): Tier[] | undefined {
  if (tierHeights(tiers, extent, precision)) return tiers;
  const next = tiers[neighbour];
  if (!next || !('mm' in next.height) || tiers.some((tier) => 'flex' in tier.height)) return;
  const fixed = tiers.reduce((sum, tier) => sum + ('mm' in tier.height ? tier.height.mm : 0), 0);
  const mm = next.height.mm + extent - fixed;
  if (mm <= 0) return;
  const adjusted = replaceAt(tiers, neighbour, { ...next, height: { mm } });
  return tierHeights(adjusted, extent, precision) ? adjusted : undefined;
}

function plan(unit: FurnitureUnit, bodyId: string, change: Change, precision: Precision): Plan {
  const bodyIndex = unit.bodies.findIndex((candidate) => candidate.id === bodyId);
  const body = unit.bodies[bodyIndex];
  if (!body) return refuse('bodyNotFound', { bodyId });
  const builtIn = unit.type === 'builtIn';
  const height = builtIn && unit.niche ? solveNiche(unit.id, unit.niche, 0).dims.h : unit.dims.h;
  let requestedHeight = height;
  let removed: Tier | undefined;
  let removedIndex = -1;
  if (change.type === 'addTopTier') {
    if (body.tiers.length >= MAX_TIERS) return refuse('limitReached', { limit: MAX_TIERS });
    if (!Number.isInteger(change.height) || change.height < 1) return refuse('tierHeight');
    if (change.mode === 'grow') {
      if (builtIn) return refuse('tierNicheHeight');
      requestedHeight += change.height;
    } else if (change.height >= height) return refuse('tierSpace', { height });
  } else {
    removedIndex = body.tiers.findIndex((tier) => tier.id === change.tierId);
    removed = body.tiers[removedIndex];
    if (!removed) return refuse('tierNotFound', { tierId: change.tierId });
    if (removedIndex === 0) return refuse('tierBase');
    if (removed.addedHeightMode === 'grow' && !builtIn) {
      const current =
        'mm' in removed.height ? removed.height.mm : tierHeights(body.tiers, height, precision)?.[removedIndex];
      if (current === undefined) return refuse('tierStackFit', { column: bodyIndex + 1, extent: height });
      requestedHeight -= current;
    }
  }
  function fitColumns(totalHeight: number): Plan {
    if (!DimsSchema.shape.h.safeParse(totalHeight).success) {
      return refuse('tierUnitHeight', { height: totalHeight, min: MIN_UNIT_HEIGHT, max: MAX_UNIT_HEIGHT });
    }
    const bodies: Body[] = [];
    for (const [index, column] of unit.bodies.entries()) {
      const selected = index === bodyIndex;
      if (!selected && totalHeight === height) {
        bodies.push(column);
        continue;
      }
      if (change.type === 'addTopTier' && !tierHeights(column.tiers, height, precision)) {
        return refuse('tierStackFit', { column: index + 1, extent: height });
      }
      const tiers = selected && removed ? column.tiers.filter((tier) => tier !== removed) : column.tiers;
      const extent = selected && change.type === 'addTopTier' ? totalHeight - change.height : totalHeight;
      const adjusted = fitTiers(tiers, extent, precision, selected && removed ? removedIndex - 1 : tiers.length - 1);
      if (!adjusted) return refuse('tierStackFit', { column: index + 1, extent });
      bodies.push(adjusted === column.tiers ? column : { ...column, tiers: adjusted });
    }
    return { ok: true, totalHeight, bodyIndex, bodies, ...(removed && { removed }) };
  }
  if (approxEq(requestedHeight, Math.round(requestedHeight))) requestedHeight = Math.round(requestedHeight);
  const result = fitColumns(requestedHeight);
  if (result.ok || !removed || requestedHeight === height) return result;
  // Edycja mogła zmienić wysokość na ułamkową albo usztywnić sąsiednią kolumnę.
  const fallback = fitColumns(height);
  return fallback.ok ? { ...fallback, keptHeight: true } : fallback;
}

function preview(result: Plan): Preview {
  return result.ok
    ? { ok: true, totalHeight: result.totalHeight, ...(result.keptHeight && { keptHeight: true }) }
    : result;
}

export function checkTopTier(
  unit: FurnitureUnit,
  bodyId: string,
  height: number,
  mode: 'keep' | 'grow',
  precision: Precision,
): Preview {
  return preview(plan(unit, bodyId, { type: 'addTopTier', height, mode }, precision));
}

export function checkRemoveTier(unit: FurnitureUnit, bodyId: string, tierId: string, precision: Precision): Preview {
  return preview(plan(unit, bodyId, { type: 'removeTier', tierId }, precision));
}

function withoutTierReferences(unit: FurnitureUnit, prefix: string, removed: Tier): FurnitureUnit {
  const nodes = new Set(Array.from(iterateNodes(removed.interior), (node) => node.id));
  const fronts = unit.fronts.filter((front) =>
    front.kind === 'hinged' ? !nodes.has(front.covers) : front.tierId !== removed.id,
  );
  const overrides = Object.fromEntries(Object.entries(unit.overrides ?? {}).filter(([key]) => !key.startsWith(prefix)));
  return { ...omit(unit, 'overrides'), fronts, ...(Object.keys(overrides).length && { overrides }) };
}

function removedIds(removed: Tier, previous: FurnitureUnit, retained: FurnitureUnit) {
  const ids = new Set([removed.id]);
  for (const node of iterateNodes(removed.interior)) {
    ids.add(node.id);
    if (node.kind === 'split') for (const divider of node.dividers) ids.add(divider.id);
    if (node.kind === 'cell' && node.insert) {
      ids.add(node.insert.id);
      if (node.insert.kind === 'drawers') for (const item of node.insert.items) ids.add(item.id);
    }
  }
  for (const front of previous.fronts) {
    if (retained.fronts.includes(front)) continue;
    ids.add(front.id);
    if (front.kind === 'sliding')
      for (const leaf of front.leaves) for (const filling of leaf.fillings) ids.add(filling.id);
  }
  return ids;
}

export function editTopTier(project: Project, command: TopTierCommand): ApplyResult {
  const unitIndex = findUnitIndex(project, command.unitId);
  const unit = project.units[unitIndex];
  if (!unit) return refuse('unitNotFound', { unitId: command.unitId });
  const result = plan(unit, command.bodyId, command, project.cuttingService.precision);
  if (!result.ok) return result;
  const { bodies, bodyIndex, totalHeight, removed } = result;
  const ids = createIdAllocator(project.nextId);
  if (command.type === 'addTopTier') {
    const body = bodies[bodyIndex];
    if (!body) return refuse('bodyNotFound', { bodyId: command.bodyId });
    const added: Tier = {
      id: ids.next(),
      height: { mm: command.height },
      interior: { id: ids.next(), kind: 'cell' },
      ...(command.mode === 'grow' && { addedHeightMode: 'grow' }),
    };
    bodies[bodyIndex] = { ...body, tiers: [...body.tiers, added] };
  }
  const prefix = removed ? `${unit.id}/${command.bodyId}.${removed.id}/` : '';
  const retained = removed ? withoutTierReferences(unit, prefix, removed) : unit;
  let changed = updateUnit(project, unitIndex, () => ({
    ...retained,
    dims: totalHeight === unit.dims.h ? unit.dims : { ...unit.dims, h: totalHeight },
    bodies,
  }));
  if (removed && project.acceptedDiagnostics?.length) {
    const accepted = withoutRemovedTargets(project.acceptedDiagnostics, prefix, removedIds(removed, unit, retained));
    changed = accepted.length ? { ...changed, acceptedDiagnostics: accepted } : omit(changed, 'acceptedDiagnostics');
  }
  return { ok: true, project: { ...changed, nextId: ids.nextId } };
}
