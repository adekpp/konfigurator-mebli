import type { Catalog } from '@/core/catalog/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import type { Insert } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { CONTACT_TOL, EPS } from '@/core/numeric/tolerance';
import type { Diagnostic, HardwarePlacement, LinearPart, Panel, PartKey } from '../types';

export interface InteriorRail {
  readonly key: PartKey;
  readonly cellId: string;
  readonly systemId: string;
  readonly from: Vec3;
  readonly to: Vec3;
  readonly section: 'oval' | 'round';
  /** Wymiary przekroju zamontowanego drążka, odpowiednio wzdłuż Z i Y. */
  readonly width: number;
  readonly height: number;
  /** Wolna wysokość pod rurą, od dołu komórki. */
  readonly hangingHeight: number;
}

/** Gniazda łączymy z bokami, a górny punkt mocowania każdej podpory pośredniej z fizyczną płytą. */
export function attachRailSupports(
  fittings: readonly HardwarePlacement[],
  panels: readonly Panel[],
  catalog: Catalog,
  diagnostics: Diagnostic[],
) {
  const ceilings = panels
    .filter((p) => p.role === 'top' || p.role === 'fixedShelf')
    .map((p) => ({ key: p.key, box: panelWorldBox(p.placement, p) }));
  const unsupported = new Set<PartKey>();
  const walls = panels
    .filter((p) => p.role === 'sideLeft' || p.role === 'sideRight' || p.role === 'partition')
    .map((p) => ({ key: p.key, box: panelWorldBox(p.placement, p) }));
  const missing = new Set<PartKey>();
  const result = fittings.map((fitting): HardwarePlacement => {
    const rail = fitting.assembly.parts[0];
    if (fitting.assembly.action !== 'rail' || !rail) return fitting;
    const { x, y, z } = fitting.position;
    const support = catalog.item(fitting.itemId);
    if (support?.kind !== 'railSupport') return fitting;
    if (support.position === 'centre') {
      const above = ceilings.find(
        ({ box }) =>
          Math.abs(box.min.y - y) <= CONTACT_TOL &&
          x >= box.min.x &&
          x <= box.max.x &&
          z >= box.min.z &&
          z <= box.max.z,
      );
      if (above) return { ...fitting, assembly: { action: 'rail', parts: [rail, above.key] } };
      unsupported.add(rail);
      return fitting;
    }
    const wall = walls.find(
      ({ box: { min, max } }) =>
        (Math.abs(x - min.x) <= CONTACT_TOL || Math.abs(x - max.x) <= CONTACT_TOL) &&
        y >= min.y &&
        y <= max.y &&
        z >= min.z &&
        z <= max.z,
    );
    if (wall) return { ...fitting, assembly: { action: 'rail', parts: [rail, wall.key] } };
    missing.add(rail);
    return fitting;
  });
  for (const rail of missing)
    diagnostics.push({
      ruleId: 'layout.railSupport',
      key: 'layout.railSupport',
      severity: 'error',
      params: {},
      targets: { parts: [rail] },
    });
  for (const rail of unsupported)
    diagnostics.push({
      ruleId: 'layout.railCeiling',
      key: 'layout.railCeiling',
      severity: 'error',
      params: {},
      targets: { parts: [rail] },
    });
  return result;
}

type RailResult =
  | {
      readonly ok: true;
      readonly rail: InteriorRail;
      readonly linear: LinearPart;
      readonly hardware: HardwarePlacement[];
    }
  | { readonly ok: false; readonly diagnostic: Diagnostic };

interface RailInput {
  readonly prefix: string;
  readonly cellId: string;
  readonly insert: Extract<Insert, { kind: 'rail' }>;
  readonly bounds: Box3;
  readonly catalog: Catalog;
  readonly precision: Precision;
}

/** Drążek wyśrodkowany w głębokości użytkowej, na wspornikach po obu stronach komórki. */
export function solveRail(input: RailInput): RailResult {
  const { prefix, cellId, insert, bounds, catalog, precision } = input;
  const fail = (key: string, params: Diagnostic['params'] = {}): RailResult => ({
    ok: false,
    diagnostic: { ruleId: key, severity: 'error', key, params, targets: { nodes: [cellId] } },
  });
  const system = catalog.rail(insert.systemId);
  if (!system) return fail('layout.missingRailSystem', { id: insert.systemId });
  const profile = catalog.item(system.profileItemId);
  if (profile?.kind !== 'railProfile') return fail('layout.missingRailProfile', { id: system.profileItemId });

  const { min, max } = bounds;
  const length = q(max.x - min.x - system.lengthAllowance, precision, 'down');
  const width = max.x - min.x;
  const supports = Math.max(0, Math.ceil((width - EPS) / system.maxSpanWithoutSupport) - 1);
  const hanger = catalog.item(system.centreSupportItemId);
  const offset =
    supports && hanger?.kind === 'railSupport' && hanger.topGap !== undefined
      ? hanger.topGap + profile.h / 2
      : system.axisBelowShelf;
  if (supports && insert.axisBelowTop !== undefined && Math.abs(insert.axisBelowTop - offset) > EPS)
    return fail('layout.railSupportHeight', { offset });
  const y = max.y - (insert.axisBelowTop ?? offset);
  const z = (min.z + max.z) / 2;
  const hangingHeight = y - profile.h / 2 - min.y;
  if (length <= 0 || hangingHeight < -EPS || y + profile.h / 2 > max.y + EPS || profile.w > max.z - min.z + EPS) {
    return fail('layout.railDimensions');
  }

  const key = `${prefix}/rail:${insert.id}`;
  const midX = (min.x + max.x) / 2;
  const assembly = { action: 'rail', parts: [key] } as const;
  const hardware: HardwarePlacement[] = [
    { itemId: system.endSupportItemId, position: { x: min.x, y, z }, assembly },
    { itemId: system.endSupportItemId, position: { x: max.x, y, z }, assembly },
  ];
  for (let i = 1; i <= supports; i++) {
    hardware.push({
      itemId: system.centreSupportItemId,
      position: { x: min.x + (width * i) / (supports + 1), y: max.y, z },
      assembly,
    });
  }

  return {
    ok: true,
    rail: {
      key,
      cellId,
      systemId: system.id,
      from: { x: midX - length / 2, y, z },
      to: { x: midX + length / 2, y, z },
      section: profile.section,
      width: profile.w,
      height: profile.h,
      hangingHeight,
    },
    linear: { key, itemId: system.profileItemId, length },
    hardware,
  };
}
