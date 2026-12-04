import type { Catalog } from '@/core/catalog/types';
import type { Box3 } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import type { FurnitureUnit, Tier } from '@/core/model/schema';
import { iterateNodes } from '@/core/model/traverse';
import { largestRemainder } from '@/core/numeric/distribute';
import { EPS } from '@/core/numeric/tolerance';
import { type PlacedPanel, placed } from '../joints/contact';
import { MODULE_HEAD_CLEARANCE } from '../joints/moduleContacts';
import { buildDrawerBox } from '../parts/drawerBox';
import type { Diagnostic, HardwarePlacement, InteriorDrawer, Panel, SlidingFrontLayout } from '../types';
import { drawerPassage } from './drawerPassage';
import type { InteriorNode } from './solve';

interface DrawersInput {
  prefix: string;
  unit: FurnitureUnit;
  tier: Tier;
  catalog: Catalog;
  precision: Precision;
  nodes: readonly InteriorNode[];
  panels: readonly Panel[];
  front: SlidingFrontLayout | undefined;
  stackedFloorY?: number;
}

export function sideSupport(
  hosts: readonly PlacedPanel[],
  x: number,
  left: boolean,
  y: number,
  top: number,
  z: number,
  front: number,
): Panel | undefined {
  return hosts.find(
    ({ box }) =>
      Math.abs((left ? box.max.x : box.min.x) - x) <= EPS &&
      box.min.y <= y + EPS &&
      box.max.y >= top - EPS &&
      box.min.z <= z + EPS &&
      box.max.z >= front - EPS,
  )?.panel;
}

export function buildDrawerInserts(input: DrawersInput) {
  const { unit, tier, catalog, prefix, precision } = input;
  const drawers: InteriorDrawer[] = [];
  const panels: Panel[] = [];
  const hardware: HardwarePlacement[] = [];
  const diagnostics: Diagnostic[] = [];
  const cells = [...iterateNodes(tier.interior)].filter((n) => n.kind === 'cell' && n.insert?.kind === 'drawers');
  if (!cells.length) return { drawers, panels, hardware, diagnostics };
  const hosts = input.panels
    .filter((p) => p.role === 'sideLeft' || p.role === 'sideRight' || p.role === 'partition')
    .map(placed);
  const boundsById = new Map(input.nodes.map(({ id, bounds }) => [id, bounds]));
  const parentById = new Map(input.nodes.map(({ id, parentId }) => [id, parentId]));
  const hingedAreas = new Set(unit.fronts.flatMap((f) => (f.kind === 'hinged' ? [f.covers] : [])));
  const unknownSliding = unit.fronts.some(
    (f) => f.kind === 'sliding' && (f.tierId === undefined || f.tierId === tier.id) && f.id !== input.front?.frontId,
  );
  for (const cell of cells) {
    if (cell.kind !== 'cell' || cell.insert?.kind !== 'drawers') continue;
    const insert = cell.insert;
    const bounds: Box3 | undefined = boundsById.get(cell.id);
    if (!bounds) continue; // Etap podziałów podał przyczynę braku geometrii komórki.
    const report = (reason: string, params: Diagnostic['params'] = {}) => {
      const key = `drawer.${reason}`;
      diagnostics.push({ ruleId: key, key, severity: 'error', params, targets: { nodes: [cell.id, insert.id] } });
    };
    let nodeId: string | undefined = cell.id;
    while (nodeId && !hingedAreas.has(nodeId)) nodeId = parentById.get(nodeId);
    if (unknownSliding || nodeId) {
      report('unsupportedFront');
      continue;
    }
    const system = catalog.drawerSystem(insert.systemId);
    if (!system || insert.placement !== 'internal') {
      report('unknownSystem');
      continue;
    }
    const wood = catalog.board(unit.materials.drawerBox ?? unit.materials.carcass);
    const hdf = catalog.board(unit.materials.back);
    const spacerBoard = catalog.board(unit.materials.carcass);
    const connector = catalog.connector(unit.construction.connector?.systemId ?? 'konfirmat-7x50');
    const nail = catalog.item('gwozdz-1.2x16');
    if (
      !wood ||
      wood.kind === 'hdf' ||
      !hdf ||
      hdf.kind !== 'hdf' ||
      !spacerBoard ||
      !connector ||
      nail?.kind !== 'fastener' ||
      nail.l <= hdf.tAct ||
      !catalog.item('gtv-h45-mocowanie')
    ) {
      report('materials');
      continue;
    }
    const { min, max } = bounds;
    const passage = drawerPassage({ start: min.x, end: max.x }, input.front);
    if (!passage) {
      report('passage');
      continue;
    }
    const t = spacerBoard.tAct;
    const manual = insert.spacer === 'auto' ? undefined : Math.round(insert.spacer / t);
    if (manual !== undefined && typeof insert.spacer === 'number' && Math.abs(manual * t - insert.spacer) > EPS) {
      report('spacerThickness', { thickness: t });
      continue;
    }
    // Przesuwana skrzynka wraz z ruchomymi członami prowadnic ma zmieścić się za obydwoma profilami skrzydeł.
    const layerCount = (blocked: number) => manual ?? Math.ceil(Math.max(0, blocked - EPS) / t);
    const layers: [number, number] = [layerCount(passage.start - min.x), layerCount(max.x - passage.end)];
    if (
      layers.some((n) => n * t > 100 + EPS) ||
      min.x + layers[0] * t < passage.start - EPS ||
      max.x - layers[1] * t > passage.end + EPS
    ) {
      report('passage');
      continue;
    }
    const fixed = insert.items.reduce((sum, item) => sum + ('mm' in item.height ? item.height.mm : 0), 0);
    const weights = insert.items.flatMap((item) => ('flex' in item.height ? [item.height.flex] : []));
    const remaining = max.y - min.y - fixed;
    if (remaining < -EPS || (weights.length && remaining <= EPS)) {
      report('stackHeight');
      continue;
    }
    const flexHeights = weights.length ? largestRemainder(remaining, weights, precision) : [];
    let flexIndex = 0;
    let y = min.y;
    const boxes: NonNullable<ReturnType<typeof buildDrawerBox>>[] = [];
    for (const item of insert.items) {
      const slot = 'mm' in item.height ? item.height.mm : (flexHeights[flexIndex++] ?? 0);
      const onStackedFloor = input.stackedFloorY !== undefined && Math.abs(y - input.stackedFloorY) <= EPS;
      const bottomGap = 3 + (onStackedFloor ? MODULE_HEAD_CLEARANCE : 0);
      const supply = catalog.deriveDrawerSystem(insert.systemId, {
        openingWidth: max.x - min.x - (layers[0] + layers[1]) * t,
        usableDepth: max.z - min.z,
        height: slot - bottomGap,
        sideThickness: wood.tAct,
        bottomThickness: hdf.tAct,
        nl: insert.nl,
        precision,
      });
      if (!supply.ok) {
        report(supply.reason, { index: boxes.length + 1 });
        break;
      }
      const z = max.z - supply.nl;
      const bottom = y + bottomGap;
      const wall = bottom + hdf.tAct;
      const lhs = sideSupport(hosts, min.x, true, wall, wall + supply.sideHeight, z, max.z);
      const rhs = sideSupport(hosts, max.x, false, wall, wall + supply.sideHeight, z, max.z);
      if (!lhs || !rhs) {
        report('support');
        break;
      }
      const built = buildDrawerBox({
        prefix,
        cellId: cell.id,
        id: item.id,
        systemId: system.id,
        box: supply,
        wood,
        hdf,
        runnerHeight: system.profileHeight,
        connector,
        origin: { x: min.x + layers[0] * t + supply.sideClearance, y: bottom, z },
        hosts: [lhs, rhs],
        layers,
        spacerBoard,
      });
      if (!built) {
        report('joint', { index: boxes.length + 1 });
        break;
      }
      boxes.push(built);
      y += slot;
    }
    if (boxes.length === insert.items.length) {
      for (const each of boxes) {
        drawers.push(each.drawer);
        panels.push(...each.panels);
        hardware.push(...each.hardware);
      }
      diagnostics.push({
        ruleId: 'drawer.checkFit',
        key: 'drawer.checkFit',
        severity: 'info',
        params: {},
        targets: { nodes: [cell.id] },
      });
    }
  }
  return { drawers, panels, hardware, diagnostics };
}
