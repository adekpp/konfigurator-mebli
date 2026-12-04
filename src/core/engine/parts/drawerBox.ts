import type { Board, ConfirmatSystem, DrawerDeriveResult } from '@/core/catalog/types';
import type { Vec3 } from '@/core/geometry/vec';
import { EPS } from '@/core/numeric/tolerance';
import { fastenerPositions, placeConfirmats } from '../joints/confirmats';
import { buttContact, placed } from '../joints/contact';
import type { HardwarePlacement, Hole, InteriorDrawer, Panel } from '../types';
import { createPanel } from './panel';
import type { PanelRole } from './roles';

interface BoxInput {
  prefix: string;
  cellId: string;
  id: string;
  systemId: string;
  box: Extract<DrawerDeriveResult, { ok: true }>;
  origin: Vec3;
  wood: Board;
  hdf: Board;
  runnerHeight: number;
  connector: ConfirmatSystem;
  hosts: readonly [Panel, Panel];
  layers: readonly [number, number];
  spacerBoard: Board;
}

/** Rezerwuje pionowy pas prowadnicy pomiędzy łbami konfirmatów. */
function runnerCentre(min: number, max: number, height: number, heads: number[], radius: number): number | undefined {
  const centre = (min + max) / 2;
  const occupied = [...new Set(heads)].sort((a, b) => a - b);
  let start = min;
  let best: number | undefined;
  for (const end of [...occupied.map((y) => y - radius), max]) {
    if (end - start >= height - EPS) {
      const y = Math.max(start + height / 2, Math.min(end - height / 2, centre));
      if (best === undefined || Math.abs(y - centre) < Math.abs(best - centre)) best = y;
    }
    start = end + 2 * radius;
  }
  return best;
}

export function buildDrawerBox(input: BoxInput) {
  const { prefix, cellId, id, box, wood, hdf, runnerHeight, connector, origin, hosts, layers, spacerBoard } = input;
  const { x, y, z } = origin;
  const wallY = y + hdf.tAct;
  const { boxWidth, sideHeight, endWidth, nl, sideClearance } = box;
  const t = wood.tAct;
  const panel = (code: string, role: PanelRole, board: Board, l: number, w: number, min: Vec3): Panel =>
    createPanel({ key: `${prefix}/drawer:${id}:${code}`, role, boardId: board.id, t: board.tAct, l, w, min });
  const left = panel('BL', 'drawerLeft', wood, nl, sideHeight, { x, y: wallY, z });
  const right = panel('BP', 'drawerRight', wood, nl, sideHeight, { x: x + boxWidth - t, y: wallY, z });
  const front = {
    ...panel('CZ', 'drawerFront', wood, endWidth, sideHeight, { x: x + t, y: wallY, z: z + nl - t }),
    lengthLimits: box.endLimits,
  };
  const back = {
    ...panel('TY', 'drawerBack', wood, endWidth, sideHeight, { x: x + t, y: wallY, z }),
    lengthLimits: box.endLimits,
  };
  const bottom = panel('DN', 'drawerBottom', hdf, box.bottomDepth, box.bottomWidth, {
    x: x + (boxWidth - box.bottomWidth) / 2,
    y,
    z: z + (nl - box.bottomDepth) / 2,
  });
  const sides = [left, right];
  const ends = [front, back];
  const parts = [...sides, ...ends, bottom];
  const holes = new Map(parts.map((p) => [p.key, [] as Hole[]]));
  const hardware: HardwarePlacement[] = [];
  for (const side of sides) {
    for (const end of ends) {
      const contact = buttContact(placed(side), placed(end));
      const sideHoles = holes.get(side.key);
      const endHoles = holes.get(end.key);
      const screws = contact && sideHoles && endHoles && placeConfirmats(contact, connector, sideHoles, endHoles);
      if (!screws) return undefined;
      for (const screw of screws.filter((s) => s.itemId === connector.screwItemId)) {
        hardware.push({ ...screw, assembly: { ...screw.assembly, action: 'drawerBox' } });
      }
    }
  }
  const runnerY = runnerCentre(
    wallY,
    wallY + sideHeight,
    runnerHeight,
    hardware.map((h) => h.position.y),
    connector.faceHole.countersinkDia / 2,
  );
  if (runnerY === undefined) return undefined;

  for (const host of [...sides, ...ends]) {
    const b = placed(host).box;
    const axis = sides.includes(host) ? 'z' : 'x';
    for (const at of fastenerPositions(b.min[axis], b.max[axis], 20, 100, 1)) {
      const pos = { x: (b.max.x + b.min.x) / 2, y, z: (b.max.z + b.min.z) / 2, [axis]: at };
      hardware.push({
        itemId: 'gwozdz-1.2x16',
        position: pos,
        assembly: { action: 'drawerBottom', parts: [bottom.key, host.key] },
      });
    }
  }
  const spacers: Panel[] = [];
  for (const side of [0, 1] as const) {
    for (let i = 0; i < layers[side]; i++) {
      const spacerX =
        side === 0
          ? x - sideClearance - (i + 1) * spacerBoard.tAct
          : x + boxWidth + sideClearance + i * spacerBoard.tAct;
      const code = (side === 0 ? 'DL' : 'DP') + (i ? `.${i + 1}` : '');
      spacers.push(panel(code, 'drawerSpacer', spacerBoard, nl, sideHeight, { x: spacerX, y: wallY, z }));
    }
  }
  const drawer: InteriorDrawer = {
    id,
    cellId,
    nl,
    boxWidth,
    runnerItemId: box.runnerItemId,
    systemId: input.systemId,
    leftSpacer: layers[0] * spacerBoard.tAct,
    rightSpacer: layers[1] * spacerBoard.tAct,
    sideClearance,
    runnerY,
    runnerHeight,
    left: left.key,
    right: right.key,
    front: front.key,
    back: back.key,
    bottom: bottom.key,
    supports: hosts.map((p) => p.key),
    spacers: spacers.map((p) => p.key),
  };
  for (const itemId of [box.runnerItemId, 'gtv-h45-mocowanie']) {
    hardware.push({
      itemId,
      position: { x, y: runnerY, z: z + nl / 2 },
      assembly: {
        action: 'drawerRunner',
        parts: [left.key, right.key, ...drawer.supports, ...drawer.spacers],
      },
    });
  }
  return { drawer, hardware, panels: [...parts.map((p) => ({ ...p, machining: holes.get(p.key) ?? [] })), ...spacers] };
}
