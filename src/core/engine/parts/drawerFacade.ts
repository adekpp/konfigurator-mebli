import type { Board, Catalog } from '@/core/catalog/types';
import { faceTowards, panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';
import { canDrill, drill } from '../joints/holes';
import type { HardwarePlacement, Hole, InteriorDrawer, Panel } from '../types';
import { createPanel } from './panel';

interface Input {
  drawer: InteriorDrawer;
  boxPanels: readonly Panel[];
  hosts: readonly [Panel, Panel];
  boundaries: readonly Panel[];
  bounds: Box3;
  y: number;
  slot: number;
  precision: Precision;
  board: Board;
  catalog: Catalog;
  gaps: { outer: number; between: number };
  topOver: boolean;
}

/** Nakładany front wchodzi pod blat. Na bokach i pozostałych wieńcach zachowuje zakład. */
export function buildDrawerFacade(input: Input) {
  const { drawer, board, catalog, hosts, bounds, y, slot, gaps, precision, topOver } = input;
  const handle = catalog.item('gtv-ray-128');
  if (
    handle?.kind !== 'frontPull' ||
    handle.screwLength === undefined ||
    handle.threadDepth === undefined ||
    board.kind === 'hdf' ||
    handle.screwLength - board.tAct < 3 ||
    handle.screwLength - board.tAct > handle.threadDepth
  )
    return undefined;
  const overlay = (panel?: Panel) => {
    if (!panel) return -gaps.between / 2;
    if (['sideLeft', 'sideRight', 'bottom', 'top'].includes(panel.role)) return panel.t - gaps.outer;
    return (panel.t - gaps.between) / 2;
  };
  const lower = input.boundaries.find((p) => {
    const b = panelWorldBox(p.placement, p);
    return Math.abs(b.max.y - y) < EPS && b.min.x <= bounds.min.x + EPS && b.max.x >= bounds.max.x - EPS;
  });
  const upper = input.boundaries.find((p) => {
    const b = panelWorldBox(p.placement, p);
    return Math.abs(b.min.y - (y + slot)) < EPS && b.min.x <= bounds.min.x + EPS && b.max.x >= bounds.max.x - EPS;
  });
  const x0 = bounds.min.x - overlay(hosts[0]),
    x1 = bounds.max.x + overlay(hosts[1]);
  const y0 = y - overlay(lower),
    y1 = y + slot + (topOver && upper?.role === 'top' ? -gaps.outer : overlay(upper));
  const l = q(x1 - x0, precision, 'down'),
    w = q(y1 - y0, precision, 'down');
  if (l < handle.length + 8 || w < 46) return undefined;
  const min = { x: (x0 + x1 - l) / 2, y: (y0 + y1 - w) / 2, z: bounds.max.z };
  const key = drawer.left.replace(/:BL$/, ':FZ');
  const panel = createPanel({ key, role: 'drawerFacade', boardId: board.id, l, w, t: board.tAct, min });
  const handleCentre = { x: min.x + l / 2, y: min.y + w - 20, z: min.z + board.tAct };
  const facadeSide = faceTowards(panel.placement.axes, '-z');
  const facadeHoles: Hole[] = [];
  const stabilizers: Vec3[] = [];
  const front = input.boxPanels.find((p) => p.role === 'drawerFront');
  const jointHoles: Hole[] = [];
  const hardware: HardwarePlacement[] = [];
  const at = (itemId: string, x: number, py: number, attachedTo?: string) =>
    hardware.push({
      itemId,
      position: { x, y: py, z: min.z },
      assembly: { action: 'drawerFacade', parts: attachedTo ? [key, attachedTo] : [key] },
    });
  const faceHole = (x: number, py: number, dia: number, depth: Hole['depth'], purpose: string) =>
    facadeHoles.push(drill(panel, facadeSide, { x, y: py, z: min.z }, { dia, depth, purpose }));
  for (const sign of [-1, 1])
    faceHole(handleCentre.x + (sign * handle.spacing) / 2, handleCentre.y, 4.5, 'through', 'handleBore');
  at(handle.id, handleCentre.x, handleCentre.y);
  if (drawer.metal) {
    if (board.tAct < 14 || !catalog.item('blum-zsf39a2')) return undefined;
    // Blum s. 7 / 11: osie od wewnętrznych ścian i dolnego punktu profilu prowadnicy; dolna min. 47,5 od brzegu.
    const bottomAxis = drawer.runnerY - 33 + 47.5;
    if (bottomAxis - min.y < 47.5 - EPS) return undefined;
    for (const [partKey, x] of [
      [drawer.left, bounds.min.x + drawer.leftSpacer + 15.5],
      [drawer.right, bounds.max.x - drawer.rightSpacer - 15.5],
    ] as const) {
      for (let i = 0; i < (drawer.metal.heightClass === 'M' ? 2 : 3); i++)
        faceHole(x, bottomAxis + i * 32, 10, 12, 'blumInserta');
      at('blum-zsf39a2', x, bottomAxis, partKey);
    }
    // Blum s. 45. KB to światło prowadnic z grubością obu ścian nośnych.
    const kb = bounds.max.x - bounds.min.x - drawer.leftSpacer - drawer.rightSpacer + hosts[0].t + hosts[1].t;
    // Zakres KB 275–1200 mm w broszurze TANDEMBOX. Szerszą komorę należy podzielić.
    if (kb < 275 || kb > 1200) return undefined;
    const count = w < 300 ? (kb > 900 ? 1 : 0) : kb > 900 ? 3 : kb >= 450 ? 2 : 1;
    if (count && !catalog.item('blum-z9610e1')) return undefined;
    const left = bounds.min.x + drawer.leftSpacer + 15.5;
    const right = bounds.max.x - drawer.rightSpacer - 15.5;
    for (let i = 1; i <= count; i++) {
      const x = left + (i * (right - left)) / (count + 1);
      const py = bottomAxis - 39.5;
      if (x - 16 - left < 105 - EPS || right - x - 16 < 105 - EPS) return undefined;
      for (const pin of [x - 16, x + 16]) faceHole(pin, py, 10, 10, 'blumExpando');
      at('blum-z9610e1', x, py, drawer.bottom);
      stabilizers.push({ x, y: py, z: min.z });
    }
  } else if (front) {
    const b = panelWorldBox(front.placement, front);
    if (handleCentre.y - 4 < b.max.y) return undefined;
    const screw = [30, 25]
      .map((n) => catalog.item(`klimas-kmh-4x${n}`))
      .find((i) => i?.kind === 'fastener' && i.l - front.t >= 8 && front.t + panel.t - i.l >= 3);
    if (screw?.kind !== 'fastener' || front.l < 84 || front.w < 50) return undefined;
    for (const x of [b.min.x + 32, b.max.x - 32])
      for (const py of [b.min.y + 18, b.max.y - 18]) {
        const hole = drill(
          front,
          faceTowards(front.placement.axes, '-z'),
          { x, y: py, z: b.min.z },
          { dia: 4.5, depth: 'through', purpose: 'facadeFix', cb: { dia: 8 } },
        );
        if (!canDrill(front, hole, [...front.machining, ...jointHoles])) return undefined;
        jointHoles.push(hole);
        faceHole(x, py, 2, 2, 'facadePilot');
        at(screw.id, x, py, front.key);
      }
  } else return undefined;
  if (facadeHoles.some((h, i) => !canDrill(panel, h, facadeHoles.slice(0, i)))) return undefined;
  return {
    facade: {
      key,
      handleId: handle.id,
      handleCentre,
      length: handle.length,
      width: handle.width,
      projection: handle.projection,
      pitch: handle.spacing,
      stabilizers,
    },
    panel: { ...panel, machining: facadeHoles },
    hardware,
    frontKey: front?.key,
    jointHoles,
  };
}
