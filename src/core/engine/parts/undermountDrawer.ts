import type { Board, ConfirmatSystem, DrawerDeriveResult, DrawerSystemData } from '@/core/catalog/types';
import { faceTowards } from '@/core/geometry/panelFrame';
import type { Vec3 } from '@/core/geometry/vec';
import { placeConfirmats } from '../joints/confirmats';
import { buttContact, placed } from '../joints/contact';
import { canDrill, drill } from '../joints/holes';
import type { HardwarePlacement, Hole, InteriorDrawer, LinearPart, Panel } from '../types';
import { createPanel } from './panel';
import type { PanelRole } from './roles';

interface Input {
  prefix: string;
  cellId: string;
  id: string;
  system: DrawerSystemData;
  box: Extract<DrawerDeriveResult, { ok: true }>;
  origin: Vec3;
  wood: Board;
  connector: ConfirmatSystem;
  hosts: readonly [Panel, Panel];
  layers: readonly [number, number];
  spacerBoard: Board;
  runnerScrew: { d: number; l: number };
}

/** Drewniana skrzynka z pełnym dnem między bokami i prześwitem pod dnem na prowadnice. */
export function buildUndermountDrawer(input: Input) {
  const { prefix, cellId, id, box, wood, connector, origin, hosts, layers, spacerBoard, system, runnerScrew } = input;
  const spec = system.undermount;
  const supply = box.undermount;
  if (!spec || !supply) return undefined;
  const { x, y, z } = origin;
  const { nl, boxWidth, sideHeight, endWidth, sideClearance } = box;
  const { boxDepth, screwOffsets } = supply;
  const t = wood.tAct;
  const floor = y + spec.bottomRecess;
  const frontZ = z + boxDepth;
  const runnerY = floor + spec.screwLineAboveBottom;
  const key = (part: string) => `${prefix}/drawer:${id}:${part}`;
  const panel = (part: string, role: PanelRole, l: number, w: number, min: Vec3, material = wood) =>
    createPanel({ key: key(part), role, boardId: material.id, t: material.tAct, l, w, min });
  const left = panel('BL', 'drawerLeft', boxDepth, sideHeight, origin);
  const right = panel('BP', 'drawerRight', boxDepth, sideHeight, { ...origin, x: x + boxWidth - t });
  const front = {
    ...panel('CZ', 'drawerFront', endWidth, sideHeight - spec.bottomRecess, { x: x + t, y: floor, z: frontZ - t }),
    lengthLimits: box.endLimits,
  };
  const back = {
    ...panel('TY', 'drawerBack', endWidth, sideHeight - spec.bottomRecess, { x: x + t, y: floor, z }),
    lengthLimits: box.endLimits,
  };
  const bottom = {
    ...panel('DN', 'drawerBottom', box.bottomDepth, box.bottomWidth, { x: x + t, y: floor, z: z + t }),
    unbanded: true as const,
  };
  const parts = [left, right, front, back, bottom];
  const holes = new Map(parts.map((p) => [p.key, [] as Hole[]]));
  const hardware: HardwarePlacement[] = [];
  const partialHoles: { key: string; hole: Hole }[] = [];
  const add = (itemId: string, action: HardwarePlacement['assembly']['action'], parts: string[], position: Vec3) =>
    hardware.push({ itemId, position, assembly: { action, parts } });

  if (spec.rearPin) {
    const { inset, aboveBottom, diameter, depth } = spec.rearPin;
    const points = [x + t + inset, x + boxWidth - t - inset].map((x) =>
      drill(
        back,
        faceTowards(back.placement.axes, '-z'),
        { x, y: floor + aboveBottom, z },
        {
          dia: diameter,
          depth,
          purpose: 'undermountRearPin',
        },
      ),
    );
    if (points.some((hole) => !canDrill(back, hole, []))) return undefined;
    holes.set(back.key, points);
  }
  for (const side of [left, right]) {
    for (const end of [front, back, bottom]) {
      const contact = buttContact(placed(side), placed(end));
      const sideHoles = holes.get(side.key);
      const endHoles = holes.get(end.key);
      const screws = contact && sideHoles && endHoles && placeConfirmats(contact, connector, sideHoles, endHoles);
      if (!screws) return undefined;
      for (const screw of screws) {
        if (screw.itemId !== connector.screwItemId) continue;
        if (end === bottom) add(screw.itemId, 'drawerBottom', [bottom.key, side.key], screw.position);
        else add(screw.itemId, 'drawerBox', [side.key, end.key], screw.position);
      }
    }
  }

  const spacers: Panel[] = [];
  const leftPlane = x - sideClearance;
  const rightPlane = x + boxWidth + sideClearance;
  for (const side of [0, 1] as const) {
    const innerX = side === 0 ? leftPlane : rightPlane;
    let railHost = hosts[side];
    for (let layer = 0; layer < layers[side]; layer++) {
      const code = (side === 0 ? 'DL' : 'DP') + (layer ? `.${layer + 1}` : '');
      const px = innerX + (side === 0 ? -layer - 1 : layer) * spacerBoard.tAct;
      const railBottom = runnerY - system.profileHeight;
      const spacer = panel(
        code,
        'drawerSpacer',
        nl,
        y + sideHeight - railBottom,
        { x: px, y: railBottom, z: frontZ - nl },
        spacerBoard,
      );
      if (layer === 0) railHost = spacer;
      spacers.push(spacer);
    }
    if (railHost.t < runnerScrew.l) return undefined;
    for (const offset of screwOffsets) {
      const position = { x: innerX, y: runnerY, z: frontZ - offset };
      const hole = {
        ...drill(railHost, faceTowards(railHost.placement.axes, side === 0 ? '+x' : '-x'), position, {
          dia: 2,
          depth: 2,
          purpose: 'undermountRunnerMark',
        }),
        fastener: { dia: runnerScrew.d, depth: runnerScrew.l },
      };
      if (!canDrill(railHost, hole, railHost.machining)) return undefined;
      partialHoles.push({ key: railHost.key, hole });
      add(spec.railScrew, 'drawerRunner', [left.key, railHost.key], position);
    }
  }
  add(box.runnerItemId, 'drawerRunner', [left.key, right.key, ...hosts.map((p) => p.key)], {
    x,
    y: runnerY,
    z: frontZ,
  });
  for (const itemId of [spec.locks, spec.lockFixings])
    add(itemId, 'drawerBottom', [bottom.key, front.key, back.key], { x, y: floor, z });

  const drawer: InteriorDrawer = {
    id,
    cellId,
    nl,
    boxWidth,
    sideClearance,
    runnerY,
    runnerHeight: system.profileHeight,
    systemId: system.id,
    runnerItemId: box.runnerItemId,
    leftSpacer: layers[0] * spacerBoard.tAct,
    rightSpacer: layers[1] * spacerBoard.tAct,
    left: left.key,
    right: right.key,
    front: front.key,
    back: back.key,
    bottom: bottom.key,
    supports: hosts.map((p) => p.key),
    spacers: spacers.map((p) => p.key),
    undermount: {
      systemName: system.name,
      boxDepth,
      bottomRecess: spec.bottomRecess,
      runnerFront: frontZ,
      runnerWidth: spec.runnerWidth,
      screwOffsets,
      catchInstruction: spec.catchInstruction,
      rearInstruction: spec.rearInstruction,
      maxLoadKg: system.maxLoadKg,
    },
  };
  const linear: LinearPart[] = [];
  return {
    drawer,
    hardware,
    panels: [...parts.map((p) => ({ ...p, machining: holes.get(p.key) ?? [] })), ...spacers],
    partialHoles,
    linear,
  };
}
