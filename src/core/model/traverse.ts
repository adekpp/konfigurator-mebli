/**
 * Wyszukiwanie i niemutujące aktualizacje w drzewie projektu (kopiowana jest tylko zmieniana gałąź,
 * reszta obiektów jest współdzielona — memoizacja per bryła w silniku i w UI działa na tożsamości obiektów).
 */
import type { Front, FurnitureUnit, LayoutNode, Project, SplitNode } from './schema';

export interface TierRef {
  readonly unitIndex: number;
  readonly bodyIndex: number;
  readonly tierIndex: number;
}

export interface NodeLocation extends TierRef {
  /** Indeksy dzieci od korzenia wnętrza poziomu do węzła (pusta lista = korzeń). */
  readonly path: readonly number[];
  readonly node: LayoutNode;
  /** Rodzic węzła (`null` dla korzenia wnętrza poziomu). */
  readonly parent: SplitNode | null;
}

/** Wszystkie węzły poddrzewa (przejście w głąb, rodzic przed dziećmi). */
export function* iterateNodes(root: LayoutNode): Generator<LayoutNode> {
  yield root;
  if (root.kind === 'split') {
    for (const child of root.children) yield* iterateNodes(child);
  }
}

/** Wszystkie węzły mebla. */
export function* iterateUnitNodes(unit: FurnitureUnit): Generator<LayoutNode> {
  for (const body of unit.bodies) {
    for (const tier of body.tiers) yield* iterateNodes(tier.interior);
  }
}

function locateIn(
  node: LayoutNode,
  nodeId: string,
  path: number[],
  parent: SplitNode | null,
): { path: number[]; node: LayoutNode; parent: SplitNode | null } | null {
  if (node.id === nodeId) return { path, node, parent };
  if (node.kind === 'cell') return null;
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (!child) continue;
    const found = locateIn(child, nodeId, [...path, i], node);
    if (found) return found;
  }
  return null;
}

export function findNode(project: Project, nodeId: string): NodeLocation | null {
  for (let unitIndex = 0; unitIndex < project.units.length; unitIndex++) {
    const unit = project.units[unitIndex];
    if (!unit) continue;
    for (let bodyIndex = 0; bodyIndex < unit.bodies.length; bodyIndex++) {
      const body = unit.bodies[bodyIndex];
      if (!body) continue;
      for (let tierIndex = 0; tierIndex < body.tiers.length; tierIndex++) {
        const tier = body.tiers[tierIndex];
        if (!tier) continue;
        const found = locateIn(tier.interior, nodeId, [], null);
        if (found) return { unitIndex, bodyIndex, tierIndex, ...found };
      }
    }
  }
  return null;
}

export function findUnitIndex(project: Project, unitId: string): number {
  return project.units.findIndex((u) => u.id === unitId);
}

export function hasRearSlidingFront(unit: Pick<FurnitureUnit, 'fronts'>): boolean {
  return unit.fronts.some((front) => front.kind === 'sliding' && front.side === 'rear');
}

export function findFront(
  project: Project,
  frontId: string,
): { readonly unitIndex: number; readonly frontIndex: number; readonly front: Front } | null {
  for (let unitIndex = 0; unitIndex < project.units.length; unitIndex++) {
    const fronts = project.units[unitIndex]?.fronts ?? [];
    const frontIndex = fronts.findIndex((f) => f.id === frontId);
    const front = fronts[frontIndex];
    if (front) return { unitIndex, frontIndex, front };
  }
  return null;
}

/** Kopia tablicy z podmienionym elementem `index`. */
export function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  return items.map((item, i) => (i === index ? value : item));
}

/** Podmienia węzeł pod ścieżką wynikiem `fn`, kopiując tylko węzły na ścieżce. */
export function replaceNodeAtPath(
  root: LayoutNode,
  path: readonly number[],
  fn: (node: LayoutNode) => LayoutNode,
): LayoutNode {
  const [head, ...rest] = path;
  if (head === undefined) return fn(root);
  if (root.kind !== 'split') throw new Error('replaceNodeAtPath: ścieżka prowadzi przez komórkę');
  const child = root.children[head];
  if (!child) throw new Error(`replaceNodeAtPath: brak dziecka ${head}`);
  return { ...root, children: replaceAt(root.children, head, replaceNodeAtPath(child, rest, fn)) };
}

export function updateUnit(project: Project, unitIndex: number, fn: (unit: FurnitureUnit) => FurnitureUnit): Project {
  const unit = project.units[unitIndex];
  if (!unit) throw new Error(`updateUnit: brak mebla ${unitIndex}`);
  return { ...project, units: replaceAt(project.units, unitIndex, fn(unit)) };
}

/** Podmienia węzeł wskazany lokalizacją (zwraca nowy projekt). */
export function updateNode(project: Project, loc: NodeLocation, fn: (node: LayoutNode) => LayoutNode): Project {
  return updateUnit(project, loc.unitIndex, (unit) => {
    const body = unit.bodies[loc.bodyIndex];
    const tier = body?.tiers[loc.tierIndex];
    if (!body || !tier) throw new Error('updateNode: nieaktualna lokalizacja węzła');
    const interior = replaceNodeAtPath(tier.interior, loc.path, fn);
    const tiers = replaceAt(body.tiers, loc.tierIndex, { ...tier, interior });
    return { ...unit, bodies: replaceAt(unit.bodies, loc.bodyIndex, { ...body, tiers }) };
  });
}
