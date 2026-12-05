/**
 * Reduktory komend edycji: `applyCommand(project, command)` zwraca nowy projekt (wejście nie jest modyfikowane)
 * albo odmowę z powodem. Nowe identyfikatory pochodzą z `project.nextId`, więc ta sama sekwencja komend daje
 * zawsze ten sam projekt.
 */

import { initialNiche, solveNiche } from '@/core/engine/layout/niche';
import { nextUnitCode } from '@/core/model/factory';
import { createIdAllocator, type IdAllocator } from '@/core/model/ids';
import {
  type CellNode,
  type Divider,
  dividerKindAllowed,
  type FurnitureUnit,
  type Insert,
  type LayoutNode,
  MAX_BODIES,
  MAX_FLEX,
  MAX_FRONTS,
  MAX_LAYOUT_DEPTH,
  MAX_MM,
  MAX_TIERS,
  MAX_UNITS,
  type Project,
  type Size,
  type SlidingFront,
  type SplitNode,
  type Tier,
} from '@/core/model/schema';
import {
  findFront,
  findNode,
  findUnitIndex,
  hasRearSlidingFront,
  replaceAt,
  updateNode,
  updateUnit,
} from '@/core/model/traverse';
import { formatIssues, parseWith } from '@/core/model/validate';
import {
  type ApplyResult,
  type EditCommand,
  EditCommandSchema,
  type EditRefusalCode,
  type InsertInput,
} from './commands';
import { omit, setOrClear } from './internal';
import { editLeafFillings } from './leafFillings';
import { editTopTier } from './topTiers';

function ok(project: Project): ApplyResult {
  return { ok: true, project };
}

function refuse(code: EditRefusalCode, params: Record<string, string | number> = {}): ApplyResult {
  return { ok: false, refusal: { code, params } };
}

/** Stosuje komendę do projektu. Projekt wejściowy pozostaje niezmieniony. */
export function applyCommand(project: Project, command: EditCommand): ApplyResult {
  const parsed = parseWith(EditCommandSchema, command);
  if (!parsed.ok) return refuse('invalidCommand', { details: formatIssues(parsed.issues).join('; ') });
  const cmd = parsed.value;

  switch (cmd.type) {
    case 'renameProject':
      return ok({ ...project, name: cmd.name });

    case 'setRoom': {
      const room = setOrClear(project.room ?? {}, 'ceilingH', cmd.ceilingH);
      const base = omit(project, 'room');
      return ok(Object.keys(room).length > 0 ? { ...base, room } : base);
    }

    case 'setCuttingService':
      return ok({ ...project, cuttingService: cmd.profile });

    case 'setDiagnosticAccepted': {
      const current = project.acceptedDiagnostics ?? [];
      if (current.includes(cmd.fingerprint) === cmd.accepted) return ok(project);
      const acceptedDiagnostics = cmd.accepted
        ? [...current, cmd.fingerprint].sort()
        : current.filter((value) => value !== cmd.fingerprint);
      return ok(
        acceptedDiagnostics.length ? { ...project, acceptedDiagnostics } : omit(project, 'acceptedDiagnostics'),
      );
    }

    case 'addUnit': {
      if (project.units.length >= MAX_UNITS) return refuse('limitReached', { limit: MAX_UNITS });
      const ids = createIdAllocator(project.nextId);
      const unitId = ids.next();
      const bodyId = ids.next();
      const tierId = ids.next();
      const cell: CellNode = { kind: 'cell', id: ids.next() };
      const fronts: SlidingFront[] = cmd.slidingFront
        ? [
            newSlidingFront(
              ids,
              tierId,
              cmd.slidingFront.systemId,
              cmd.slidingFront.leafCount,
              cmd.slidingFront.softClose,
            ),
          ]
        : [];
      const unit: FurnitureUnit = {
        id: unitId,
        code: nextUnitCode(project, cmd.unitType),
        type: cmd.unitType,
        dims: cmd.dims,
        construction: cmd.construction ?? {},
        materials: cmd.materials,
        bodies: [{ id: bodyId, width: { flex: 1 }, tiers: [{ id: tierId, height: { flex: 1 }, interior: cell }] }],
        fronts: cmd.unitType === 'builtIn' ? fronts.map(nicheFront) : fronts,
        ...(cmd.unitType === 'builtIn' && { niche: initialNiche(cmd.dims) }),
      };
      return ok({ ...project, units: [...project.units, unit], nextId: ids.nextId });
    }

    case 'removeUnit': {
      if (findUnitIndex(project, cmd.unitId) < 0) return refuse('unitNotFound', { unitId: cmd.unitId });
      return ok({ ...project, units: project.units.filter((u) => u.id !== cmd.unitId) });
    }

    case 'setUnitType': {
      const current = project.units.find((u) => u.id === cmd.unitId);
      if (!current) return refuse('unitNotFound', { unitId: cmd.unitId });
      if (current.type === cmd.unitType) return ok(project);
      if (hasRearSlidingFront(current)) return refuse('rearSlidingPresent');
      if (cmd.unitType === 'builtIn')
        return applyCommand(project, { type: 'setNiche', unitId: current.id, niche: initialNiche(current.dims) });
      return withUnit(project, cmd.unitId, (unit) => ({
        ...omit(unit, 'niche'),
        type: cmd.unitType,
        code: nextUnitCode(project, cmd.unitType),
        fronts: unit.fronts.filter((f) => f.kind !== 'sliding' || f.mount !== 'niche'),
      }));
    }

    case 'setUnitDims':
      return withUnit(project, cmd.unitId, (unit) => ({
        ...unit,
        dims: { w: cmd.dims.w ?? unit.dims.w, h: cmd.dims.h ?? unit.dims.h, d: cmd.dims.d ?? unit.dims.d },
      }));

    case 'setNiche': {
      const current = project.units.find((u) => u.id === cmd.unitId);
      if (current && hasRearSlidingFront(current)) return refuse('rearSlidingPresent');
      if (current && (current.fronts.length > 1 || current.fronts.some((f) => f.kind !== 'sliding')))
        return refuse('nicheFronts');
      return withUnit(project, cmd.unitId, (unit) => {
        const dims = solveNiche(unit.id, cmd.niche, 0).dims;
        const valid =
          dims.w >= 100 && dims.w <= 12000 && dims.h >= 100 && dims.h <= 3500 && dims.d >= 100 && dims.d <= 1500;
        return {
          ...unit,
          type: 'builtIn',
          niche: cmd.niche,
          fronts: unit.fronts.map((f) => (f.kind === 'sliding' && f.mount !== 'niche' ? nicheFront(f) : f)),
          ...(valid && { dims }),
        };
      });
    }
    case 'setConstruction': {
      const current = project.units.find((u) => u.id === cmd.unitId);
      if (current && cmd.construction.back?.kind !== 'none' && hasRearSlidingFront(current))
        return refuse('rearSlidingPresent');
      return withUnit(project, cmd.unitId, (unit) => ({ ...unit, construction: cmd.construction }));
    }

    case 'addTopTier':
    case 'removeTier':
      return editTopTier(project, cmd);

    case 'addBody':
    case 'addTier':
    case 'setBodyWidth':
    case 'setTierHeight': {
      const unitIndex = findUnitIndex(project, cmd.unitId);
      const unit = project.units[unitIndex];
      if (!unit) return refuse('unitNotFound', { unitId: cmd.unitId });
      const ids = createIdAllocator(project.nextId);
      const saveBodies = (bodies: FurnitureUnit['bodies']) =>
        ok({ ...updateUnit(project, unitIndex, () => ({ ...unit, bodies })), nextId: ids.nextId });
      const emptyTier = (): Tier => ({
        id: ids.next(),
        height: { flex: 1 },
        interior: { id: ids.next(), kind: 'cell' },
      });
      if (cmd.type === 'addBody') {
        if (unit.bodies.length >= MAX_BODIES) return refuse('limitReached', { limit: MAX_BODIES });
        return saveBodies([...unit.bodies, { id: ids.next(), width: { flex: 1 }, tiers: [emptyTier()] }]);
      }
      const b = unit.bodies.findIndex(({ id }) => id === cmd.bodyId);
      const body = unit.bodies[b];
      if (!body) return refuse('bodyNotFound', { bodyId: cmd.bodyId });
      if (cmd.type === 'setBodyWidth') return saveBodies(replaceAt(unit.bodies, b, { ...body, width: cmd.width }));
      if (cmd.type === 'addTier') {
        if (body.tiers.length >= MAX_TIERS) return refuse('limitReached', { limit: MAX_TIERS });
        return saveBodies(replaceAt(unit.bodies, b, { ...body, tiers: [...body.tiers, emptyTier()] }));
      }
      const t = body.tiers.findIndex(({ id }) => id === cmd.tierId);
      const tier = body.tiers[t];
      if (!tier) return refuse('tierNotFound', { tierId: cmd.tierId });
      return saveBodies(
        replaceAt(unit.bodies, b, { ...body, tiers: replaceAt(body.tiers, t, { ...tier, height: cmd.height }) }),
      );
    }

    case 'setMaterials':
      return withUnit(project, cmd.unitId, (unit) => ({ ...unit, materials: cmd.materials }));

    case 'setPartOverride':
      return withUnit(project, cmd.unitId, (unit) => {
        const rest = Object.fromEntries(Object.entries(unit.overrides ?? {}).filter(([key]) => key !== cmd.partKey));
        const overrides = cmd.override === null ? rest : { ...rest, [cmd.partKey]: cmd.override };
        return Object.keys(overrides).length > 0 ? { ...unit, overrides } : omit(unit, 'overrides');
      });

    case 'splitCell':
      return splitCell(project, cmd);

    case 'removeDivider':
      return removeDivider(project, cmd.nodeId, cmd.index);

    case 'setSplitSizes': {
      const loc = findNode(project, cmd.nodeId);
      if (!loc) return refuse('nodeNotFound', { nodeId: cmd.nodeId });
      const split = loc.node;
      if (split.kind !== 'split') return refuse('notSplit', { nodeId: cmd.nodeId });
      if (cmd.sizes.length !== split.children.length) {
        return refuse('sizesCountMismatch', { expected: split.children.length, actual: cmd.sizes.length });
      }
      return ok(updateNode(project, loc, () => ({ ...split, sizes: cmd.sizes })));
    }

    case 'setDivider':
      return setDivider(project, cmd);

    case 'syncPartitionsToLeaves':
      return syncPartitionsToLeaves(project, cmd.nodeId, cmd.leafCount);

    case 'setCellInsert': {
      const loc = findNode(project, cmd.nodeId);
      if (!loc) return refuse('nodeNotFound', { nodeId: cmd.nodeId });
      const cell = loc.node;
      if (cell.kind !== 'cell') return refuse('notCell', { nodeId: cmd.nodeId });
      if (cmd.insert === null) return ok(updateNode(project, loc, () => omit(cell, 'insert')));
      const ids = createIdAllocator(project.nextId);
      const insert = materializeInsert(cmd.insert, cell.insert, ids);
      return ok({ ...updateNode(project, loc, () => ({ ...cell, insert })), nextId: ids.nextId });
    }

    case 'setHingedFront': {
      const location = findNode(project, cmd.nodeId);
      if (!location) return refuse('nodeNotFound', { nodeId: cmd.nodeId });
      const unit = project.units[location.unitIndex];
      if (!unit) return refuse('nodeNotFound', { nodeId: cmd.nodeId });
      const previous = unit.fronts.find((f) => f.kind === 'hinged' && f.covers === cmd.nodeId);
      if (cmd.front && unit.type === 'builtIn') return refuse('nicheFronts');
      if (!previous && cmd.front && unit.fronts.length >= MAX_FRONTS)
        return refuse('limitReached', { limit: MAX_FRONTS });
      const ids = createIdAllocator(project.nextId);
      const changed = cmd.front
        ? { ...cmd.front, kind: 'hinged' as const, id: previous?.id ?? ids.next(), covers: cmd.nodeId }
        : null;
      const fronts = previous
        ? unit.fronts.flatMap((f) => (f.id !== previous.id ? [f] : changed ? [changed] : []))
        : changed
          ? [...unit.fronts, changed]
          : unit.fronts;
      return ok({ ...updateUnit(project, location.unitIndex, (u) => ({ ...u, fronts })), nextId: ids.nextId });
    }

    case 'addSlidingFront': {
      const unitIndex = findUnitIndex(project, cmd.unitId);
      const unit = project.units[unitIndex];
      if (!unit) return refuse('unitNotFound', { unitId: cmd.unitId });
      if (!unit.bodies.some((b) => b.tiers.some((t) => t.id === cmd.tierId))) {
        return refuse('tierNotFound', { tierId: cmd.tierId });
      }
      const side = cmd.side ?? 'front';
      if (side === 'rear' && (unit.type !== 'wardrobe' || unit.construction.back?.kind !== 'none'))
        return refuse('rearSlidingNeedsOpenBack');
      if (
        unit.fronts.some(
          (f) =>
            f.kind === 'sliding' &&
            (unit.type === 'builtIn' || (f.tierId === cmd.tierId && (f.side ?? 'front') === side)),
        )
      ) {
        return refuse('tierHasSlidingFront', { tierId: cmd.tierId });
      }
      if (unit.fronts.length >= MAX_FRONTS) return refuse('limitReached', { limit: MAX_FRONTS });
      const ids = createIdAllocator(project.nextId);
      const standard = newSlidingFront(ids, cmd.tierId, cmd.front.systemId, cmd.front.leafCount, cmd.front.softClose);
      const front: SlidingFront =
        unit.type === 'builtIn' ? nicheFront(standard) : side === 'rear' ? { ...standard, side } : standard;
      return ok({
        ...updateUnit(project, unitIndex, (u) => ({ ...u, fronts: [...u.fronts, front] })),
        nextId: ids.nextId,
      });
    }

    case 'setSlidingFront':
      return withSlidingFront(project, cmd.frontId, (front) => ({
        ...front,
        systemId: cmd.patch.systemId ?? front.systemId,
        leafCount: cmd.patch.leafCount ?? front.leafCount,
        softClose: cmd.patch.softClose ?? front.softClose,
      }));

    case 'setLeafFillings': {
      const location = findFront(project, cmd.frontId);
      if (!location) return refuse('frontNotFound', { frontId: cmd.frontId });
      const { front, frontIndex, unitIndex } = location;
      if (front.kind !== 'sliding') return refuse('notSlidingFront', { frontId: cmd.frontId });
      const ids = createIdAllocator(project.nextId);
      const changed = updateUnit(project, unitIndex, (unit) => editLeafFillings(unit, front, frontIndex, cmd, ids));
      return ok({ ...changed, nextId: ids.nextId });
    }

    case 'removeFront': {
      const found = findFront(project, cmd.frontId);
      if (!found) return refuse('frontNotFound', { frontId: cmd.frontId });
      return ok(
        updateUnit(project, found.unitIndex, (unit) => ({
          ...unit,
          fronts: unit.fronts.filter((f) => f.id !== cmd.frontId),
        })),
      );
    }
  }
}

/** Dopasowuje główny podział do drzwi. Usunąć można tylko puste komórki na końcu. */
function syncPartitionsToLeaves(project: Project, nodeId: string, count: number): ApplyResult {
  const loc = findNode(project, nodeId);
  if (!loc) return refuse('nodeNotFound', { nodeId });
  if (loc.parent !== null || (loc.node.kind === 'split' && loc.node.axis !== 'x')) return refuse('anchorNotAllowed');

  const unit = project.units[loc.unitIndex];
  if (!unit) return refuse('nodeNotFound', { nodeId });
  const root = loc.node;
  const ids = createIdAllocator(project.nextId);
  const children: LayoutNode[] = root.kind === 'split' ? root.children.slice(0, count) : [{ ...root, id: ids.next() }];
  const existingDividers = root.kind === 'split' ? root.dividers : [];
  if (root.kind === 'split') {
    for (const child of root.children.slice(count)) {
      if (child.kind !== 'cell' || child.insert) return refuse('mergeNeedsCells');
      if (unit.fronts.some((front) => front.kind === 'hinged' && front.covers === child.id)) {
        return refuse('nodeHasFront', { nodeId: child.id });
      }
    }
  }
  while (children.length < count) children.push({ kind: 'cell', id: ids.next() });
  const dividers: Divider[] = Array.from({ length: count - 1 }, (_, index) => {
    const previous = existingDividers[index];
    return {
      ...previous,
      id: previous?.id ?? ids.next(),
      kind: 'partition',
      anchor: { to: 'slidingOverlap', index },
    };
  });
  const split: SplitNode = {
    kind: 'split',
    id: root.id,
    axis: 'x',
    children,
    sizes: children.map(() => ({ flex: 1 })),
    dividers,
  };
  return ok({ ...updateNode(project, loc, () => split), nextId: ids.nextId });
}

/** Stosuje komendy po kolei; zatrzymuje się na pierwszej odmowie. */
export function applyCommands(project: Project, commands: readonly EditCommand[]): ApplyResult {
  let current = project;
  for (const command of commands) {
    const result = applyCommand(current, command);
    if (!result.ok) return result;
    current = result.project;
  }
  return ok(current);
}

function withUnit(project: Project, unitId: string, fn: (unit: FurnitureUnit) => FurnitureUnit): ApplyResult {
  const unitIndex = findUnitIndex(project, unitId);
  if (unitIndex < 0) return refuse('unitNotFound', { unitId });
  return ok(updateUnit(project, unitIndex, fn));
}

function withSlidingFront(project: Project, frontId: string, fn: (front: SlidingFront) => SlidingFront): ApplyResult {
  const found = findFront(project, frontId);
  if (!found) return refuse('frontNotFound', { frontId });
  const { front } = found;
  if (front.kind !== 'sliding') return refuse('notSlidingFront', { frontId });
  return ok(
    updateUnit(project, found.unitIndex, (unit) => ({
      ...unit,
      fronts: replaceAt(unit.fronts, found.frontIndex, fn(front)),
    })),
  );
}

function nicheFront(front: SlidingFront): SlidingFront {
  return { ...omit(front, 'tierId'), mount: 'niche' };
}

function newSlidingFront(
  ids: IdAllocator,
  tierId: string,
  systemId: string,
  leafCount: SlidingFront['leafCount'],
  softClose: boolean,
): SlidingFront {
  return { kind: 'sliding', id: ids.next(), systemId, mount: 'inCarcass', tierId, leafCount, softClose, leaves: [] };
}

/**
 * Nadaje ID nowemu wkładowi. Wkład tego samego rodzaju zachowuje ID (i ID szuflad wg pozycji), więc klucze formatek
 * i nadpisania przetrwają zmianę systemu czy wysokości.
 */
function materializeInsert(input: InsertInput, previous: Insert | undefined, ids: IdAllocator): Insert {
  const id = previous?.kind === input.kind ? previous.id : ids.next();
  switch (input.kind) {
    case 'rail':
      return { ...input, id };
    case 'drawers': {
      const previousItems = previous?.kind === 'drawers' ? previous.items : [];
      return {
        ...input,
        id,
        items: input.items.map((item, k) => ({ ...item, id: previousItems[k]?.id ?? ids.next() })),
      };
    }
    default:
      return { ...input, id };
  }
}

/** Gdzie trafia wkład dzielonej komórki: drążek przy podziale półkami — do górnej części, reszta — do pierwszej. */
function insertTarget(insert: Insert, axis: 'x' | 'y', count: number): number {
  return axis === 'y' && insert.kind === 'rail' ? count - 1 : 0;
}

function splitCell(project: Project, cmd: Extract<EditCommand, { type: 'splitCell' }>): ApplyResult {
  const loc = findNode(project, cmd.nodeId);
  if (!loc) return refuse('nodeNotFound', { nodeId: cmd.nodeId });
  const cell = loc.node;
  if (cell.kind !== 'cell') return refuse('notCell', { nodeId: cmd.nodeId });
  if (!dividerKindAllowed(cmd.axis, cmd.dividerKind)) {
    return refuse('dividerKindMismatch', { kind: cmd.dividerKind, axis: cmd.axis });
  }
  // Korzeń ma głębokość 1, a dzieci nowego podziału będą o dwa poziomy niżej niż ścieżka do komórki.
  if (loc.path.length + 2 > MAX_LAYOUT_DEPTH) return refuse('tooDeep', { max: MAX_LAYOUT_DEPTH });

  const ids = createIdAllocator(project.nextId);
  const children: CellNode[] = Array.from({ length: cmd.count }, () => ({ kind: 'cell', id: ids.next() }));
  const dividers: Divider[] = Array.from({ length: cmd.count - 1 }, () => ({ id: ids.next(), kind: cmd.dividerKind }));
  if (cell.insert) {
    const target = insertTarget(cell.insert, cmd.axis, cmd.count);
    children[target] = { kind: 'cell', id: children[target]?.id ?? ids.next(), insert: cell.insert };
  }
  const split: SplitNode = {
    kind: 'split',
    id: cell.id,
    axis: cmd.axis,
    children,
    sizes: children.map(() => ({ flex: 1 })),
    dividers,
  };
  return ok({ ...updateNode(project, loc, () => split), nextId: ids.nextId });
}

/**
 * Rozmiar scalonej komórki: dwie flex → suma wag; jedna flex → ona (pochłania resztę); dwa stałe → suma mm
 * (grubość usuniętego dzielnika przejmują komórki flex rodzica).
 */
function mergeSizes(a: Size, b: Size): Size {
  if ('flex' in a && 'flex' in b) return { flex: Math.min(a.flex + b.flex, MAX_FLEX) };
  if ('flex' in a) return a;
  if ('flex' in b) return b;
  return { mm: Math.min(a.mm + b.mm, MAX_MM) };
}

function removeDivider(project: Project, nodeId: string, index: number): ApplyResult {
  const loc = findNode(project, nodeId);
  if (!loc) return refuse('nodeNotFound', { nodeId });
  const split = loc.node;
  if (split.kind !== 'split') return refuse('notSplit', { nodeId });
  const a = split.children[index];
  const b = split.children[index + 1];
  const sizeA = split.sizes[index];
  const sizeB = split.sizes[index + 1];
  if (index >= split.dividers.length || !a || !b || !sizeA || !sizeB) {
    return refuse('dividerIndexOutOfRange', { index, count: split.dividers.length });
  }
  if (a.kind !== 'cell' || b.kind !== 'cell') return refuse('mergeNeedsCells', { nodeId });
  if (a.insert && b.insert) return refuse('mergeBothHaveInserts', { nodeId });

  // Przy dwóch dzieciach podział znika, a scalona komórka przejmuje ID podziału (ten sam obszar).
  const collapse = split.children.length === 2;
  const removedIds = collapse ? [a.id, b.id] : [b.id];
  const unit = project.units[loc.unitIndex];
  const covering = unit?.fronts.find((f) => f.kind === 'hinged' && removedIds.includes(f.covers));
  if (covering) return refuse('nodeHasFront', { frontId: covering.id });

  const insert = a.insert ?? b.insert;
  const mergedId = collapse ? split.id : a.id;
  const merged: CellNode = insert ? { kind: 'cell', id: mergedId, insert } : { kind: 'cell', id: mergedId };
  if (collapse) return ok(updateNode(project, loc, () => merged));

  const children: LayoutNode[] = [...split.children.slice(0, index), merged, ...split.children.slice(index + 2)];
  const sizes: Size[] = [...split.sizes.slice(0, index), mergeSizes(sizeA, sizeB), ...split.sizes.slice(index + 2)];
  const dividers = [...split.dividers.slice(0, index), ...split.dividers.slice(index + 1)];
  return ok(updateNode(project, loc, () => ({ ...split, children, sizes, dividers })));
}

function setDivider(project: Project, cmd: Extract<EditCommand, { type: 'setDivider' }>): ApplyResult {
  const loc = findNode(project, cmd.nodeId);
  if (!loc) return refuse('nodeNotFound', { nodeId: cmd.nodeId });
  const split = loc.node;
  if (split.kind !== 'split') return refuse('notSplit', { nodeId: cmd.nodeId });
  const current = split.dividers[cmd.index];
  if (!current) return refuse('dividerIndexOutOfRange', { index: cmd.index, count: split.dividers.length });

  let divider: Divider = { ...current, kind: cmd.patch.kind ?? current.kind };
  divider = setOrClear(divider, 'boardId', cmd.patch.boardId);
  divider = setOrClear(divider, 'setback', cmd.patch.setback);
  divider = setOrClear(divider, 'anchor', cmd.patch.anchor);

  if (!dividerKindAllowed(split.axis, divider.kind)) {
    return refuse('dividerKindMismatch', { kind: divider.kind, axis: split.axis });
  }
  const { anchor } = divider;
  if (anchor) {
    const isTierRoot = loc.path.length === 0;
    if (!isTierRoot || split.axis !== 'x' || divider.kind !== 'partition') return refuse('anchorNotAllowed');
    if (split.dividers.some((d, i) => i !== cmd.index && d.anchor?.index === anchor.index)) {
      return refuse('anchorTaken', { index: anchor.index });
    }
  }
  return ok(updateNode(project, loc, () => ({ ...split, dividers: replaceAt(split.dividers, cmd.index, divider) })));
}
