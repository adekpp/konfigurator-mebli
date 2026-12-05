import type { Catalog } from '@/core/catalog/types';
import { faceTowards, panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3 } from '@/core/geometry/vec';
import type { FurnitureUnit } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { canDrill, drill } from '../joints/holes';
import { HINGE_ROW_INSET, type HingedDraft, hingeError } from '../layout/hingeGeometry';
import type { InteriorRail } from '../layout/rail';
import type { Diagnostic, HardwarePlacement, HingedLeaf, Hole, Panel } from '../types';
import { createPanel } from './panel';

/**
 * Rzędy skrajne są wstępnie oddalone o 100 mm. Zmiana rzędu omija półkę, prowadnicę
 * lub drugą puszkę na przegrodzie. Żaden niekompletny zestaw nie zostawia otworów.
 */
export function placeHinges(
  drafts: readonly HingedDraft[],
  structure: readonly Panel[],
  unit: FurnitureUnit,
  catalog: Catalog,
  by: Hole['by'],
  rails: readonly InteriorRail[],
) {
  const hosts = new Map<string, Hole[]>();
  const parts: Panel[] = [],
    leaves: HingedLeaf[] = [],
    hardware: HardwarePlacement[] = [],
    diagnostics: Diagnostic[] = [];
  const obstacles = structure
    .filter(
      (p) => p.role === 'fixedShelf' || p.role === 'adjShelf' || p.role === 'drawerSpacer' || p.role === 'partition',
    )
    .map((p) => panelWorldBox(p.placement, p));
  for (const r of rails)
    obstacles.push({
      min: { x: r.from.x, y: r.from.y - r.height / 2, z: r.from.z - r.width / 2 },
      max: { x: r.to.x, y: r.to.y + r.height / 2, z: r.to.z + r.width / 2 },
    });
  for (const d of drafts) {
    const { min, max } = d.bounds;
    const left = d.side === 'L';
    const sign = left ? 1 : -1;
    const edge = left ? min.x : max.x;
    const hostBox = panelWorldBox(d.host.placement, d.host);
    const hostX = left ? hostBox.max.x : hostBox.min.x;
    const hostFace = faceTowards(d.host.placement.axes, left ? '+x' : '-x');
    const setback = d.front.style === 'inset' ? d.board.tAct + d.system.plateInset : 0;
    const plateZ = hostBox.max.z - 37 - setback;
    const box = createPanel({
      key: d.key,
      role: left ? 'hingedLeft' : 'hingedRight',
      boardId: d.board.id,
      l: max.y - min.y,
      w: max.x - min.x,
      t: d.board.tAct,
      min,
    });
    const band = unit.materials.edgeThick ?? unit.materials.edgeThin;
    const existing = hosts.get(d.host.key) ?? [];
    const cupFixing = d.system.cupFixing ?? { spacing: 45, offset: 9.5 };
    const holes: Hole[] = [],
      plateHoles: Hole[] = [],
      hinges: number[] = [];
    const facts: HardwarePlacement[] = [];
    const add = (itemId: string, action: HardwarePlacement['assembly']['action'], x: number, y: number, z: number) =>
      facts.push({
        itemId,
        position: { x, y, z },
        assembly: { action, parts: action === 'hingePlate' ? [d.key, d.host.key] : [d.key] },
      });
    const avoid = obstacles.filter(
      (b) =>
        b.min.z < hostBox.max.z &&
        b.max.z > hostBox.max.z - d.system.armLength - setback &&
        (left
          ? b.min.x <= hostX + d.system.variants[d.variant].armProjection && b.max.x > hostX
          : b.max.x >= hostX - d.system.variants[d.variant].armProjection && b.min.x < hostX),
    );
    const free = (y: number, b: Box3) =>
      y + d.system.flangeWidth / 2 + 2 <= b.min.y || y - d.system.flangeWidth / 2 - 2 >= b.max.y;
    for (let i = 0; i < d.count; i++) {
      const base = min.y + HINGE_ROW_INSET + ((max.y - min.y - 2 * HINGE_ROW_INSET) * i) / (d.count - 1);
      let found = false;
      for (const shift of [0, 20, -20, 32, -32, 40, -40, 64, -64, 96, -96]) {
        const y = q(base + shift, 0.1);
        if (
          y < min.y + 90 ||
          y > max.y - 90 ||
          (hinges.length && y - (hinges.at(-1) ?? 0) < d.system.flangeWidth + 4) ||
          avoid.some((b) => !free(y, b))
        )
          continue;
        const support = [-16, 16].map((dy) => {
          const h = drill(
            d.host,
            hostFace,
            { x: hostX, y: y + dy, z: plateZ },
            { dia: 2, depth: d.system.platePilotDepth, purpose: 'hingePlate' },
          );
          const screw = d.system.plateScrewId && catalog.item(d.system.plateScrewId);
          return screw && screw.kind === 'fastener'
            ? { ...h, fastener: { dia: screw.d, depth: Math.min(d.host.t, screw.l) } }
            : h;
        });
        if (!support.every((h) => canDrill(d.host, h, [...d.host.machining, ...existing, ...plateHoles]))) continue;
        const x = edge + sign * (d.cupB + 17.5);
        holes.push({
          ...drill(box, 'A', { x, y, z: min.z }, { dia: 35, depth: d.system.cupDepth, purpose: 'hingeCup' }),
          by,
        });
        const cupScrewX = x + sign * cupFixing.offset;
        for (const dy of [-cupFixing.spacing / 2, cupFixing.spacing / 2]) {
          holes.push(
            drill(box, 'A', { x: cupScrewX, y: y + dy, z: min.z }, { dia: 2, depth: 2, purpose: 'hingeCupMark' }),
          );
          if (d.system.cupScrewId) add(d.system.cupScrewId, 'hinge', cupScrewX, y + dy, min.z);
        }
        add(d.system.variants[d.variant].itemId, 'hinge', x, y, min.z);
        if (d.system.plateId) add(d.system.plateId, 'hingePlate', hostX, y, plateZ);
        if (d.system.plateScrewId)
          for (const dy of [-16, 16]) add(d.system.plateScrewId, 'hingePlate', hostX, y + dy, plateZ);
        hinges.push(y);
        plateHoles.push(...support);
        found = true;
        break;
      }
      if (!found) break;
    }
    const hingeSpread = (hinges.at(-1) ?? 0) - (hinges[0] ?? 0);
    if (hinges.length !== d.count || hingeSpread <= box.w || hingeSpread < (d.system.minHingeSpread ?? 0)) {
      diagnostics.push(hingeError(d.front.id, 'positions'));
      continue;
    }
    const handle = d.pullId && catalog.item(d.pullId);
    let pullBounds: Box3 | undefined;
    if (handle && handle.kind === 'frontPull') {
      const x = left ? max.x - 35 : min.x + 35;
      const middle = (min.y + max.y) / 2;
      const bounds = {
        min: { x: x - handle.width / 2, y: middle - handle.length / 2, z: max.z },
        max: { x: x + handle.width / 2, y: middle + handle.length / 2, z: max.z + handle.projection },
      };
      const handleHoles = [-1, 1].map((s) =>
        drill(
          box,
          'B',
          { x, y: middle + (s * handle.spacing) / 2, z: max.z },
          { dia: 4.5, depth: 'through', purpose: 'hingePull' },
        ),
      );
      if (bounds.min.y < min.y || bounds.max.y > max.y) {
        diagnostics.push(hingeError(d.front.id, 'pullSize', { length: handle.length, height: max.y - min.y }));
        continue;
      }
      if (bounds.min.x < min.x || bounds.max.x > max.x || handleHoles.some((h) => !canDrill(box, h, holes))) {
        diagnostics.push(hingeError(d.front.id, 'pull'));
        continue;
      }
      holes.push(...handleHoles);
      add(handle.id, 'frontPull', x, middle, max.z);
      pullBounds = bounds;
    }
    hosts.set(d.host.key, [...existing, ...plateHoles]);
    parts.push({ ...box, edges: { D1: band, D2: band, S1: band, S2: band }, machining: holes });
    hardware.push(...facts);
    leaves.push({
      key: box.key,
      frontId: d.front.id,
      covers: d.front.covers,
      side: d.side,
      variant: d.variant,
      style: d.front.style,
      systemId: d.system.id,
      support: d.host.key,
      hingeItemId: d.system.variants[d.variant].itemId,
      bounds: d.bounds,
      angle: d.system.angle,
      massKg: d.massKg,
      overlay: d.overlay,
      adjustment: d.adjustment,
      cupB: d.cupB,
      hinges,
      pullId: d.pullId,
      ...(pullBounds && { pullBounds }),
    });
  }
  return { parts, leaves, hardware, diagnostics, hosts };
}
