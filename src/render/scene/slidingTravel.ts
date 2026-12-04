import type { SceneLeaf } from './buildSceneModel';

const EPS = 1e-6;

/** Skrajne przesunięcia (mm), przy zachowaniu kolejności skrzydeł na jednym torze. */
export function slidingTravel(leaf: SceneLeaf, leaves: readonly SceneLeaf[], offsets: ReadonlyMap<string, number>) {
  if (leaf.hinge) return { min: Math.min(0, leaf.hinge.angle), max: Math.max(0, leaf.hinge.angle) };
  let min = leaf.start - leaf.x0;
  let max = leaf.end - leaf.x1;
  for (const neighbour of leaves) {
    if (neighbour.id === leaf.id || neighbour.frontId !== leaf.frontId || neighbour.channel !== leaf.channel) continue;
    const offset = offsets.get(neighbour.id) ?? 0;
    if (neighbour.index < leaf.index) {
      min = Math.max(min, neighbour.x1 + offset - leaf.x0);
    } else {
      max = Math.min(max, neighbour.x0 + offset - leaf.x1);
    }
  }
  return { min, max };
}

/** Zamknięcie wraca do pozycji projektu, gdy sąsiednie skrzydło nie blokuje toru. */
export function slidingTarget(
  leaf: SceneLeaf,
  leaves: readonly SceneLeaf[],
  offsets: ReadonlyMap<string, number>,
  closing: boolean,
): number {
  const { min, max } = slidingTravel(leaf, leaves, offsets);
  const current = offsets.get(leaf.id) ?? 0;
  if (min > max) return current;
  if (closing) return Math.max(min, Math.min(0, max));
  if (Math.abs(min - current) > Math.abs(max - current) + EPS) return min;
  return max;
}
