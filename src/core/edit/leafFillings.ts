import type { IdAllocator } from '@/core/model/ids';
import type { Filling, FurnitureUnit, SlidingFront } from '@/core/model/schema';
import { replaceAt } from '@/core/model/traverse';
import type { EditCommand } from './commands';
import { omit } from './internal';

/** Przy podziale pierwsza fizyczna płyta zmienia klucz, ale zachowuje swój dekor i obrzeża. */
export function editLeafFillings(
  unit: FurnitureUnit,
  front: SlidingFront,
  frontIndex: number,
  cmd: Extract<EditCommand, { type: 'setLeafFillings' }>,
  ids: IdAllocator,
): FurnitureUnit {
  const leaves = [...front.leaves];
  while (leaves.length <= cmd.leafIndex) leaves.push({ fillings: [] });
  const previous = leaves[cmd.leafIndex]?.fillings ?? [];
  const fillings = cmd.fillings.map((value, i) => ({ ...value, id: previous[i]?.id ?? ids.next() }));
  leaves[cmd.leafIndex] = { fillings };
  while (leaves.length && leaves.at(-1)?.fillings.length === 0) leaves.pop();
  const updated = { ...unit, fronts: replaceAt(unit.fronts, frontIndex, { ...front, leaves }) };
  if (!unit.overrides) return updated;
  const body = unit.bodies.find((b) => b.tiers.some((t) => t.id === front.tierId));
  if (!body) return updated;
  const base = `${unit.id}/${body.id}.${front.tierId}/sliding:${front.id}/SK${cmd.leafIndex + 1}-WP`;
  const key = (parts: readonly Filling[], i: number) => (parts.length > 1 ? `${base}:${parts[i]?.id}` : base);
  const overrides = { ...unit.overrides };
  for (let i = 0; i < Math.max(1, previous.length); i++) {
    const from = key(previous, i);
    const prior = unit.overrides[from];
    if (!prior) continue;
    delete overrides[from];
    if (i >= Math.max(1, fillings.length)) continue;
    const materialChanged =
      cmd.materialIndex === i ||
      previous[i]?.materialId !== fillings[i]?.materialId ||
      (previous[i]?.kind ?? 'board') !== (fillings[i]?.kind ?? 'board');
    const keep = materialChanged ? omit(prior, 'boardId') : prior;
    if (Object.keys(keep).length) overrides[key(fillings, i)] = keep;
  }
  return Object.keys(overrides).length ? { ...updated, overrides } : omit(updated, 'overrides');
}
