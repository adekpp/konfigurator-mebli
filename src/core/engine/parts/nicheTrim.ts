import type { Board } from '@/core/catalog/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import type { FurnitureUnit } from '@/core/model/schema';
import type { NicheLayout } from '../layout/niche';
import type { CarcassModule, Diagnostic, HardwarePlacement, Panel } from '../types';
import { createPanel } from './panel';

/** Rezerwa płyty wsporczej i powrotów maskownic zachodząca na korpus w kierunku ściany tylnej. */
const BEARING = 80;

export function nicheIssue(unitId: string, key: string, params: Diagnostic['params'] = {}): Diagnostic {
  return { ruleId: key, key, severity: 'error', params, targets: { nodes: [unitId] } };
}

export function intersects(a: Box3, b: Box3): boolean {
  return (['x', 'y', 'z'] as const).every((k) => a.min[k] < b.max[k] && a.max[k] > b.min[k]);
}

export function buildNicheTrim(unit: FurnitureUnit, n: NicheLayout, board: Board, modules: readonly CarcassModule[]) {
  const panels: Panel[] = [];
  const hardware: HardwarePlacement[] = [];
  const diagnostics: Diagnostic[] = [];
  const { x0, x1, zFront } = n.opening;
  const { d, h } = n.dims;
  const t = board.tAct;
  const side = unit.niche?.clearance?.side ?? 40;
  const prefix = `${unit.id}/niche`;
  function part(suffix: string, role: Panel['role'], l: number, w: number, min: Vec3, extra: Partial<Panel> = {}) {
    const piece = { ...createPanel({ key: `${prefix}/${suffix}`, role, l, w, t, min, boardId: board.id }), ...extra };
    panels.push(piece);
    return piece.key;
  }
  function screw(part: string, support: string, position: Vec3) {
    hardware.push({ itemId: 'wkret-spax-4x30', position, assembly: { action: 'nicheTrim', parts: [part, support] } });
  }
  const result = { panels, hardware, diagnostics };
  if (side < t || d < BEARING || (n.topTrack === 'header' && n.topMin - h <= t) || t < 16 || t > 20) {
    diagnostics.push(nicheIssue(unit.id, 'niche.support', { t }));
    return result;
  }
  for (const [left, suffix] of [
    [true, 'L'],
    [false, 'P'],
  ] as const) {
    const x = left ? x0 - t : x1;
    const support = part(`LS-${suffix}`, 'nicheReturn', h, zFront - t - d + BEARING, { x, y: 0, z: d - BEARING });
    const face = part(
      `MS-${suffix}`,
      'nicheFiller',
      n.topMin,
      side,
      { x: left ? x0 - side : x1, y: 0, z: zFront - t },
      {
        scribeBlank: { l: n.topMax + n.allowance, w: (left ? x0 - n.leftWall : n.rightWall - x1) + n.allowance },
        edges: { [left ? 'D2' : 'D1']: unit.materials.edgeThin },
      },
    );
    const column = modules.filter((m) => m.bodyIndex === (left ? 0 : unit.bodies.length - 1));
    for (const m of column) {
      const ys = [m.bounds.min.y + 75, (m.bounds.min.y + m.bounds.max.y) / 2, m.bounds.max.y - 75];
      if (m.bounds.max.y - m.bounds.min.y < 200) {
        diagnostics.push(nicheIssue(unit.id, 'niche.support', { t }));
        continue;
      }
      const panelKey = `${m.partPrefix}/side:${left ? 'L' : 'R'}`;
      for (const y of ys) {
        screw(support, panelKey, { x: left ? x0 + t : x1 - t, y, z: d - 40 });
        screw(face, support, { x: x + t / 2, y, z: zFront });
      }
    }
  }
  if (n.topTrack === 'header') {
    const support = part(
      'PT',
      'nicheHeader',
      x1 - x0,
      zFront - d + BEARING,
      { x: x0, y: h, z: d - BEARING },
      { edges: { D1: unit.materials.edgeThin } },
    );
    const blenda = part(
      'BLD',
      'nicheFascia',
      x1 - x0,
      n.topMin - h - t,
      { x: x0, y: h + t, z: zFront - t },
      {
        scribeBlank: { l: x1 - x0, w: n.topMax - h - t + n.allowance },
      },
    );
    for (const m of modules.filter((m) => Math.abs(m.bounds.max.y - h) < 0.001)) {
      if (m.bounds.max.x - m.bounds.min.x < 180) {
        diagnostics.push(nicheIssue(unit.id, 'niche.support', { t }));
        continue;
      }
      for (const x of [m.bounds.min.x + 65, m.bounds.max.x - 65]) {
        for (const z of [d - 55, d - 25]) screw(support, `${m.partPrefix}/top`, { x, y: h - t, z });
        screw(blenda, support, { x, y: h, z: zFront - t / 2 });
      }
    }
  }
  return result;
}

/** Obwiednia przesuwających się drzwi obejmuje każdy kanał w całym świetle, także poza położeniem zamkniętym. */
export function nicheCollisions(
  n: NicheLayout,
  modules: readonly CarcassModule[],
  trim: readonly Panel[],
  trackZone: number,
) {
  const { x0, x1, y1, zFront } = n.opening;
  const blocks = [
    ...modules.map((m) => ({ name: `korpus B${m.bodyIndex + 1}-K${m.tierIndex + 1}`, box: m.bounds })),
    ...trim.map((p) => ({ name: p.key.split('/').at(-1) ?? p.key, box: panelWorldBox(p.placement, p) })),
    ...(trackZone
      ? [
          {
            name: 'tory i droga skrzydeł',
            box: { min: { x: x0, y: 0, z: zFront - trackZone }, max: { x: x1, y: y1, z: zFront } },
          },
        ]
      : []),
  ];
  return n.obstacles.flatMap((o) =>
    blocks
      .filter((b) => intersects(b.box, o.bounds))
      .map((b) => nicheIssue(n.unitId, 'niche.obstacle', { name: o.name, part: b.name })),
  );
}
