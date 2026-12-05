import type { AccessoryKit, Catalog } from '@/core/catalog/types';
import { type Box3, boxSize } from '@/core/geometry/vec';
import type { FurnitureUnit, Tier } from '@/core/model/schema';
import { iterateNodes } from '@/core/model/traverse';
import { EPS } from '@/core/numeric/tolerance';
import { placed } from '../joints/contact';
import type { Diagnostic, HardwarePlacement, InteriorAccessory, Panel, SlidingFrontLayout } from '../types';
import { openingForInsert } from './drawerPassage';
import { sideSupport } from './drawers';
import type { InteriorNode } from './solve';

interface Input {
  prefix: string;
  unit: FurnitureUnit;
  tier: Tier;
  catalog: Catalog;
  nodes: readonly InteriorNode[];
  panels: readonly Panel[];
  front: SlidingFrontLayout | undefined;
  module: Box3;
}

export function defaultAccessoryOffset(item: AccessoryKit, height: number) {
  const spec = item.spec;
  if (spec.type === 'lift') return spec.headroom;
  return Math.max(0, Math.min(spec.type === 'trouserRack' ? 700 : 20, height - spec.height));
}

function measure(kit: AccessoryKit, cell: Box3, module: Box3, offset: number) {
  const { min, max } = cell,
    size = boxSize(cell),
    spec = kit.spec;
  if (size.x < kit.minWidth - EPS || size.x > kit.maxWidth + EPS) return { error: 'width' } as const;
  if (!Number.isFinite(offset) || offset < 0) return { error: 'height' } as const;
  if (spec.type !== 'lift') {
    if (size.z < spec.minDepth - EPS) return { error: 'depth' } as const;
    if (offset + spec.height > size.y + EPS) return { error: 'height' } as const;
    // Rys. planowania: 55 mm od frontu zabudowy i 51 mm od frontu ramy do tego samego mocowania.
    const z = max.z - 4;
    const bounds = {
      min: { x: min.x, y: min.y + offset, z: z - spec.depth },
      max: { x: max.x, y: min.y + offset + spec.height, z },
    };
    const movement = { min: { ...bounds.min }, max: { ...bounds.max, z: max.z + spec.extension } };
    const mount = {
      min: {
        ...bounds.min,
        y: Math.max(bounds.min.y, bounds.max.y - 58),
        z: max.z - spec.firstFixing - spec.fixingPitch,
      },
      max: { ...bounds.max, z: max.z - spec.firstFixing },
    };
    return { bounds, movement, mount };
  }
  if (offset < spec.headroom - EPS) return { error: 'headroom' } as const;
  const z = (module.min.z + module.max.z) / 2;
  const y = max.y - offset;
  const base = y - spec.raisedHeight;
  const mount = {
    min: { x: min.x, y: base, z: z - spec.housingDepth / 2 },
    max: { x: max.x, y: base + spec.housingHeight, z: z + spec.housingDepth / 2 },
  };
  if (mount.min.z < min.z - EPS || mount.max.z > max.z + EPS) return { error: 'depth' } as const;
  const bounds = { min: { ...mount.min, y: Math.min(base, y - spec.handleLength) }, max: { ...mount.max, y } };
  if (bounds.min.y < min.y - EPS) return { error: 'height' } as const;
  const reach = spec.housingDepth / 2 + spec.reachFromHousing;
  const drop = spec.raisedHeight - spec.loweredHeight;
  const radius = (reach ** 2 + drop ** 2) / (2 * drop);
  const pivot = y - radius;
  const plane = Math.min(Math.max(0, module.max.z - z), reach);
  // Pochwyt wisi pod drążkiem. Do przekroczenia frontu musi minąć podłogę/sąsiednią komorę.
  const insideTip = pivot + Math.sqrt(Math.max(0, radius ** 2 - plane ** 2)) - spec.handleLength;
  const loweredTip = base + spec.loweredHeight - spec.handleLength;
  if (insideTip < min.y - EPS || loweredTip < 0) return { error: 'sweep' } as const;
  const movement = {
    min: { ...bounds.min, y: Math.min(bounds.min.y, loweredTip) },
    max: { ...bounds.max, z: z + reach },
  };
  return { bounds, movement, mount };
}

export function buildAccessories(input: Input) {
  const accessories: InteriorAccessory[] = [],
    hardware: HardwarePlacement[] = [],
    diagnostics: Diagnostic[] = [];
  const cells = [...iterateNodes(input.tier.interior)].filter(
    (node) => node.kind === 'cell' && node.insert && node.insert.kind !== 'rail' && node.insert.kind !== 'drawers',
  );
  if (!cells.length) return { accessories, hardware, diagnostics };
  const hosts = input.panels
    .filter((p) => p.role === 'sideLeft' || p.role === 'sideRight' || p.role === 'partition')
    .map(placed);
  const nodes = new Map(input.nodes.map((n) => [n.id, n]));
  for (const node of cells) {
    const insert = node.kind === 'cell' && node.insert;
    if (!insert || insert.kind === 'drawers' || insert.kind === 'rail') continue;
    const cell = nodes.get(node.id);
    if (!cell) continue;
    const report = (reason: string, extra: Diagnostic['params'] = {}) => {
      const key = `accessory.${reason}`;
      diagnostics.push({
        key,
        ruleId: key,
        severity: 'error',
        params: { id: insert.systemId, ...extra },
        targets: { nodes: [node.id, insert.id] },
      });
    };
    const kit = input.catalog.item(insert.systemId);
    if (kit?.kind !== 'accessoryKit' || kit.spec.type !== insert.kind) {
      report('sku');
      continue;
    }
    const unsupported = Object.keys(insert.params ?? {}).filter(
      (key) => key !== 'offset' && (key !== 'load' || kit.spec.type !== 'lift'),
    );
    if (unsupported.length) {
      report('params', { names: unsupported.join(', ') });
      continue;
    }
    const load = insert.params?.load;
    if (load !== undefined && kit.spec.type === 'lift' && (load < 0 || load > kit.spec.loadKg)) {
      report('load', { max: kit.spec.loadKg });
      continue;
    }
    const size = boxSize(cell.bounds);
    const offset = insert.params?.offset ?? defaultAccessoryOffset(kit, size.y);
    const solved = measure(kit, cell.bounds, input.module, offset);
    if ('error' in solved) {
      report(solved.error, {
        min: kit.minWidth,
        max: kit.maxWidth,
        width: size.x,
        depth: size.z,
        required: kit.spec.type === 'lift' ? kit.spec.housingDepth : kit.spec.minDepth,
      });
      continue;
    }
    const { bounds, movement, mount } = solved;
    let parent: InteriorNode | undefined = cell;
    const ancestry = new Set<string>();
    while (parent) {
      ancestry.add(parent.id);
      parent = parent.parentId ? nodes.get(parent.parentId) : undefined;
    }
    const unknownFront = input.unit.fronts.some((f) =>
      f.kind === 'hinged'
        ? ancestry.has(f.covers)
        : f.side !== 'rear' && (f.tierId === undefined || f.tierId === input.tier.id) && f.id !== input.front?.frontId,
    );
    const passage = openingForInsert({ start: bounds.min.x, end: bounds.max.x }, input.front);
    if (unknownFront || !passage || passage.start > bounds.min.x + EPS || passage.end < bounds.max.x - EPS) {
      report('passage', { width: size.x });
      continue;
    }
    const supports = [true, false].map((left) =>
      sideSupport(hosts, left ? bounds.min.x : bounds.max.x, left, mount.min.y, mount.max.y, mount.min.z, mount.max.z),
    );
    const [left, right] = supports;
    if (!left || !right) {
      report('support');
      continue;
    }
    const key = `${input.prefix}/accessory:${insert.id}`;
    const parking = Object.fromEntries([...passage.offsets].map(([i, dx]) => [`${input.front?.frontId}/${i + 1}`, dx]));
    accessories.push({
      key,
      kind: insert.kind,
      itemId: kit.id,
      spec: kit.spec,
      parking,
      cellId: cell.id,
      hosts: [left.key, right.key],
      bounds,
      movement,
      offset,
      frontClearance: Math.max(0, movement.max.z - input.module.max.z),
    });
    hardware.push({
      itemId: kit.id,
      position: mount.min,
      assembly: { action: 'accessory', parts: [key, left.key, right.key] },
    });
  }
  return { accessories, hardware, diagnostics };
}
