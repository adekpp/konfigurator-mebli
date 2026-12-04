import type { Board, DrawerDeriveResult, DrawerSystemData } from '@/core/catalog/types';
import { faceTowards } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import { drill } from '../joints/holes';
import type { HardwarePlacement, Hole, InteriorDrawer, LinearPart, Panel } from '../types';
import { createPanel } from './panel';

type Metal = NonNullable<DrawerSystemData['metal']>;
type Size = Extract<DrawerDeriveResult, { ok: true }>;
interface Input {
  prefix: string;
  cellId: string;
  id: string;
  systemId: string;
  system: Metal;
  box: Size;
  origin: Vec3;
  wood: Board;
  hosts: readonly [Panel, Panel];
  layers: readonly [number, number];
  spacerBoard: Board;
  sideHeight: number;
  runnerScrew: { d: number; l: number };
  external: boolean;
}
const bounds = (x: number, y: number, z: number, w: number, h: number, d: number): Box3 => ({
  min: { x, y, z },
  max: { x: x + w, y: y + h, z: z + d },
});

/** Oś mocowania leży 33 mm nad podstawą. Profil oraz boki to zakupione części, nie formatki. */
export function buildMetalDrawer(input: Input) {
  const {
    box,
    wood,
    system,
    cellId,
    id,
    layers,
    hosts,
    spacerBoard,
    origin: { x, y, z },
    sideHeight,
  } = input;
  const supply = box.metal;
  if (!supply) throw new Error('Brak wymiarów szuflady metalowej');
  const prefix = `${input.prefix}/drawer:${id}:`;
  const key = (suffix: string) => prefix + suffix;
  const { nl, boxWidth: lw } = box;
  const frontZ = z + nl;
  const runnerY = y + 33;
  // Nominalny górny punkt obrysu boku od podstawy (s. 9/13). Dolna krawędź boku wynika z jego wysokości.
  const sideY = y + (system.heightClass === 'M' ? 95.5 : 127.5) - sideHeight;
  const left = key('BL'),
    right = key('BP'),
    front = key(input.external ? 'FZ' : 'CZ');
  const bottomY = input.external ? y + 9 : sideY;
  const backZ = input.external ? frontZ - box.bottomDepth - wood.tAct : z;
  const bottom = createPanel({
    key: key('DN'),
    role: 'drawerBottom',
    boardId: wood.id,
    l: box.bottomDepth,
    w: box.bottomWidth,
    t: wood.tAct,
    min: { x: x + 37.5, y: bottomY, z: backZ + wood.tAct },
  });
  const back = createPanel({
    key: key('TY'),
    role: 'drawerBack',
    boardId: wood.id,
    l: box.endWidth,
    w: system.backHeight,
    t: wood.tAct,
    min: { x: x + (lw - box.endWidth) / 2, y: bottomY, z: backZ },
  });
  type Geometry = NonNullable<InteriorDrawer['metal']>['profiles'][number];
  const profiles: Geometry[] = [];
  const partialHoles: { key: string; hole: Hole }[] = [];
  const spacers: Panel[] = [];
  const hardware: HardwarePlacement[] = [];
  const add = (itemId: string, action: HardwarePlacement['assembly']['action'], parts: string[], position: Vec3) =>
    hardware.push({ itemId, position, assembly: { action, parts } });
  // Projekt zaznacza punkt pod wkręt na głębokość 2 mm. Docelowy pilot należy dobrać do wkrętu i płyty.
  const mark = (panel: Panel, dir: '-z' | '+x' | '-x', at: Vec3, purpose: string) =>
    drill(panel, faceTowards(panel.placement.axes, dir), at, { dia: 2, depth: 2, purpose });
  const backHoles: Hole[] = [];
  for (const i of [0, 1] as const) {
    const side = i === 0 ? left : right;
    const sx = i === 0 ? x : x + lw;
    let railHost = hosts[i];
    for (let n = 0; n < layers[i]; n++) {
      const code = (i === 0 ? 'DL' : 'DP') + (n ? `.${n + 1}` : '');
      const px = i === 0 ? sx - (n + 1) * spacerBoard.tAct : sx + n * spacerBoard.tAct;
      const panel = createPanel({
        key: key(code),
        role: 'drawerSpacer',
        boardId: spacerBoard.id,
        t: spacerBoard.tAct,
        l: nl,
        w: sideHeight,
        min: { x: px, y: sideY, z },
      });
      spacers.push(panel);
      if (n === 0) railHost = panel;
    }
    for (const distance of supply.screwOffsets) {
      const pos = { x: sx, y: runnerY, z: frontZ - distance };
      partialHoles.push({
        key: railHost.key,
        hole: {
          ...mark(railHost, i === 0 ? '+x' : '-x', pos, 'blumRunnerMark'),
          fastener: { dia: input.runnerScrew.d, depth: input.runnerScrew.l },
        },
      });
      add(system.runnerScrew, 'drawerRunner', [left, railHost.key], pos);
    }
    const backEdge = i === 0 ? x + (lw - box.endWidth) / 2 + 9 : x + (lw + box.endWidth) / 2 - 9;
    for (const down of system.heightClass === 'M' ? [20, 52] : [22, 54, 86]) {
      backHoles.push(
        mark(back, '-z', { x: backEdge, y: bottomY + system.backHeight - down, z: backZ }, 'blumBackMark'),
      );
    }
    // Rysunek przekrojowy podaje 37,5 mm na okucia po każdej stronie dna. Modele profili są obwiedniami poglądowymi.
    const edgeX = i === 0 ? x : x + lw - 37.5;
    profiles.push(
      {
        key: side,
        parent: side,
        role: i === 0 ? 'left' : 'right',
        bounds: bounds(edgeX, sideY, z, 37.5, sideHeight, nl),
      },
      { key: `${side}/runner`, parent: side, role: 'runner', bounds: bounds(edgeX, y, z, 37.5, 33, nl) },
    );
  }
  if (!input.external) {
    const frontX = x + (lw - supply.frontLength) / 2;
    // Zespół czoła łączy boki z odcinkiem Z31L1036A poprzez dwa mocowania ZIF.71.
    // Obwiednie uchwytu i mocowań są uproszczone do prezentacji. Wymiary cięcia pochodzą z katalogu.
    const frontY = y + 3;
    const lip = 37.5;
    const bracketWidth = frontX - (x + lip);
    profiles.push(
      {
        key: front,
        parent: front,
        role: 'front',
        bounds: bounds(frontX, frontY, frontZ - 20, supply.frontLength, 97.9, 8),
      },
      {
        key: `${front}/L`,
        parent: front,
        role: 'frontBracket',
        bounds: bounds(x + lip, frontY, frontZ - 20, bracketWidth, 97.9, 8),
      },
      {
        key: `${front}/P`,
        parent: front,
        role: 'frontBracket',
        bounds: bounds(frontX + supply.frontLength, frontY, frontZ - 20, bracketWidth, 97.9, 8),
      },
      {
        key: `${front}/handle`,
        parent: front,
        role: 'handle',
        bounds: bounds(x + lw / 2 - 20, sideY + 24, frontZ - 12, 40, 28, 12),
      },
    );
  }
  add(supply.sides, 'drawerBox', [left, right], { x, y: sideY, z });
  add(system.backBracket, 'drawerBox', [back.key, left, right], { x, y: sideY, z });
  add(system.assemblyFixings, 'drawerBox', [back.key, bottom.key], { x, y: sideY, z });
  for (const item of input.external ? [] : [system.frontBrackets, system.handle])
    add(item, 'drawerBottom', [front], { x: x + lw / 2, y: sideY, z: frontZ });
  add(box.runnerItemId, 'drawerRunner', [left, right, ...hosts.map((p) => p.key)], { x, y: runnerY, z });
  const drawer: InteriorDrawer = {
    id,
    cellId,
    systemId: input.systemId,
    nl,
    boxWidth: lw,
    sideClearance: 0,
    runnerHeight: 33,
    runnerY,
    runnerItemId: box.runnerItemId,
    left,
    right,
    front,
    back: back.key,
    bottom: bottom.key,
    supports: hosts.map((p) => p.key),
    spacers: spacers.map((p) => p.key),
    leftSpacer: layers[0] * spacerBoard.tAct,
    rightSpacer: layers[1] * spacerBoard.tAct,
    metal: { heightClass: system.heightClass, profiles, screwOffsets: supply.screwOffsets, runnerFront: frontZ },
  };
  const linear: LinearPart[] = input.external
    ? []
    : [{ key: front, itemId: system.frontProfile, length: supply.frontLength, stockLength: 1036 }];
  return {
    drawer,
    panels: [
      { ...bottom, unbanded: true as const },
      { ...back, unbanded: true as const, machining: backHoles },
      ...spacers,
    ],
    hardware,
    partialHoles,
    linear,
  };
}
