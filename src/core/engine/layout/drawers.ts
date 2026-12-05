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
import { buildDrawerFacade } from '../parts/drawerFacade';
import { buildMetalDrawer } from '../parts/metalDrawer';
import type {
  Diagnostic,
  HardwarePlacement,
  Hole,
  InteriorDrawer,
  LinearPart,
  Panel,
  SlidingFrontLayout,
} from '../types';
import { drawerPassage } from './drawerPassage';
import type { HingedDraft } from './hingeGeometry';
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
  hinged?: readonly HingedDraft[];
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
  const linear: LinearPart[] = [];
  const marks = new Map<string, Hole[]>();
  const result = { drawers, panels, hardware, diagnostics, linear, marks };
  const cells = [...iterateNodes(tier.interior)].filter((n) => n.kind === 'cell' && n.insert?.kind === 'drawers');
  if (!cells.length) return result;
  const hosts = input.panels
    .filter((p) => p.role === 'sideLeft' || p.role === 'sideRight' || p.role === 'partition')
    .map(placed);
  const boundsById = new Map(input.nodes.map(({ id, bounds }) => [id, bounds]));
  const parentById = new Map(input.nodes.map(({ id, parentId }) => [id, parentId]));
  const hingedAreas = new Set(unit.fronts.flatMap((f) => (f.kind === 'hinged' ? [f.covers] : [])));
  const unknownSliding = unit.fronts.some(
    (f) =>
      f.kind === 'sliding' &&
      f.side !== 'rear' &&
      (f.tierId === undefined || f.tierId === tier.id) &&
      f.id !== input.front?.frontId,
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
    const external = insert.placement === 'external';
    const doorLeaves = input.hinged?.filter((leaf) => leaf.front.covers === nodeId) ?? [];
    if (unknownSliding || (nodeId && (!doorLeaves.length || external)) || (external && input.front)) {
      report('unsupportedFront');
      continue;
    }
    const system = catalog.drawerSystem(insert.systemId);
    if (!system) {
      report('unknownSystem');
      continue;
    }
    const metalMin = system.metal ? (external ? system.metal.externalMinSlot : system.metal.minSlot) : 0;
    const wood = catalog.board(system.metal?.boardId ?? unit.materials.drawerBox ?? unit.materials.carcass);
    const hdf = system.metal ? wood : catalog.board(unit.materials.back);
    const spacerBoard = catalog.board(unit.materials.carcass);
    const connector = catalog.connector('konfirmat-7x50');
    const nail = catalog.item('gwozdz-1.2x16');
    const runnerScrew = system.metal && catalog.item(system.metal.runnerScrew);
    if (
      !wood ||
      (system.metal ? wood.kind !== 'chipboard' : wood.kind === 'hdf') ||
      !hdf ||
      !spacerBoard ||
      (!system.metal &&
        (hdf.kind !== 'hdf' ||
          connector?.kind !== 'confirmat' ||
          nail?.kind !== 'fastener' ||
          nail.l <= hdf.tAct ||
          !catalog.item('gtv-h45-mocowanie')))
    ) {
      report(system.metal ? 'metalMaterials' : 'materials');
      continue;
    }
    const { min, max } = bounds;
    const available = drawerPassage({ start: min.x, end: max.x }, input.front);
    if (!available) {
      report('passage');
      continue;
    }
    const passage = { ...available };
    let setback = 0;
    // Po otwarciu ogranicza nas zarówno front, jak i maksymalny obrys ramienia w świetle komory.
    // Rezerwujemy 3 mm warsztatowego luzu ponad obrysem z rysunku przy pełnym otwarciu.
    for (const leaf of doorLeaves) {
      const m = hosts.find((h) => h.panel.key === leaf.host.key);
      if (!m) continue;
      const variant = leaf.system.variants[leaf.variant];
      const inset = Math.max(variant.doorProjection, variant.armProjection) + Math.abs(leaf.adjustment) + 3;
      if (leaf.side === 'L') passage.start = Math.max(passage.start, m.box.max.x + inset);
      else passage.end = Math.min(passage.end, m.box.min.x - inset);
      if (Math.abs(leaf.side === 'L' ? m.box.max.x - min.x : m.box.min.x - max.x) < EPS) {
        // Dystanse przy ścianie muszą się kończyć za ramieniem zawiasu również po zamknięciu.
        setback = Math.max(setback, leaf.system.armLength + 2);
      }
    }
    const frontZ = max.z - setback;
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
    const facadeBoard = catalog.board(unit.materials.fronts ?? unit.materials.carcass);
    const boundaries = input.panels.filter((p) => ['bottom', 'top', 'fixedShelf', 'adjShelf'].includes(p.role));
    const boxes: (NonNullable<ReturnType<typeof buildDrawerBox>> | ReturnType<typeof buildMetalDrawer>)[] = [];
    for (const item of insert.items) {
      const slot = 'mm' in item.height ? item.height.mm : (flexHeights[flexIndex++] ?? 0);
      const onStackedFloor = input.stackedFloorY !== undefined && Math.abs(y - input.stackedFloorY) <= EPS;
      const bottomGap =
        (system.metal ? (external ? (unit.construction.frontGaps?.between ?? 2) / 2 : 0) : 3) +
        (onStackedFloor ? MODULE_HEAD_CLEARANCE : 0);
      const supply = catalog.deriveDrawerSystem(insert.systemId, {
        placement: insert.placement,
        openingWidth: max.x - min.x - (layers[0] + layers[1]) * t,
        usableDepth: frontZ - min.z,
        height: slot - bottomGap,
        sideThickness: wood.tAct,
        bottomThickness: hdf.tAct,
        nl: insert.nl,
        precision,
      });
      if (!supply.ok) {
        report(
          system.metal && ['depth', 'precision', 'length', 'height'].includes(supply.reason)
            ? `metal${supply.reason[0]?.toUpperCase()}${supply.reason.slice(1)}`
            : supply.reason,
          {
            index: boxes.length + 1,
            ...(system.metal && { minimum: metalMin }),
            ...(supply.reason === 'width' && {
              runnerLength: supply.runnerLength,
              ...(supply.automaticLength !== undefined && { automaticLength: supply.automaticLength }),
            }),
          },
        );
        break;
      }
      const z = frontZ - supply.nl;
      const bottom = y + bottomGap;
      const wall = bottom + (system.metal ? 0 : hdf.tAct);
      const wallTop = wall + (system.metal ? metalMin : supply.sideHeight);
      const lhs = sideSupport(hosts, min.x, true, wall, wallTop, z, frontZ);
      const rhs = sideSupport(hosts, max.x, false, wall, wallTop, z, frontZ);
      if (!lhs || !rhs) {
        report('support');
        break;
      }
      const common = {
        prefix,
        cellId: cell.id,
        id: item.id,
        systemId: system.id,
        box: supply,
        wood,
        layers,
        spacerBoard,
        hosts: [lhs, rhs] as const,
        origin: { x: min.x + layers[0] * t + supply.sideClearance, y: bottom, z },
      };
      const built = system.metal
        ? runnerScrew?.kind === 'fastener' &&
          buildMetalDrawer({ ...common, external, system: system.metal, sideHeight: system.profileHeight, runnerScrew })
        : connector?.kind === 'confirmat' &&
          buildDrawerBox({
            ...common,
            hdf,
            runnerHeight: system.profileHeight,
            connector,
          });
      if (!built) {
        report('joint', { index: boxes.length + 1 });
        break;
      }
      if (external) {
        const facing =
          facadeBoard &&
          buildDrawerFacade({
            drawer: built.drawer,
            boxPanels: built.panels,
            hosts: [lhs, rhs],
            boundaries,
            bounds,
            y,
            slot,
            precision,
            board: facadeBoard,
            catalog,
            gaps: unit.construction.frontGaps ?? { outer: 2, between: 2 },
            topOver: unit.construction.top === 'over',
          });
        if (!facing) {
          report('facadeFit', { index: boxes.length + 1 });
          break;
        }
        built.drawer = { ...built.drawer, facade: facing.facade };
        for (const [i, p] of built.panels.entries())
          if (p.key === facing.frontKey) built.panels[i] = { ...p, machining: [...p.machining, ...facing.jointHoles] };
        built.panels.push(facing.panel);
        built.hardware.push(...facing.hardware);
      }
      boxes.push(built);
      y += slot;
    }
    if (boxes.length === insert.items.length) {
      for (const each of boxes) {
        drawers.push(each.drawer);
        panels.push(...each.panels);
        hardware.push(...each.hardware);
        if ('partialHoles' in each) {
          linear.push(...each.linear);
          for (const { key, hole } of each.partialHoles) {
            const here = marks.get(key) ?? [];
            here.push(hole);
            marks.set(key, here);
          }
        }
      }
      diagnostics.push({
        ruleId: system.metal ? 'drawer.metalCheck' : 'drawer.checkFit',
        key: system.metal ? 'drawer.metalCheck' : 'drawer.checkFit',
        severity: 'info',
        params: {},
        targets: { nodes: [cell.id] },
      });
    }
  }
  return result;
}
