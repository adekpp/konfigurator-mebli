import type { Catalog } from '@/core/catalog/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import type { Precision } from '@/core/model/cuttingService';
import type { Insert } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { CONTACT_TOL, EPS } from '@/core/numeric/tolerance';
import type { Diagnostic, HardwarePlacement, LinearPart, Panel, PartKey } from '../types';

export const DEFAULT_GARMENT_DEPTH = 550;
export const DEFAULT_GARMENT_HEIGHT = 1000;

type RailInsert = Extract<Insert, { kind: 'rail' }>;

interface RailSlot {
  readonly suffix: '' | ':rear' | ':lower' | ':lower-rear';
  readonly row?: 'front' | 'rear';
  readonly level?: 'upper' | 'lower';
}

const slots: Readonly<Record<NonNullable<RailInsert['arrangement']> | 'single', readonly RailSlot[]>> = {
  single: [{ suffix: '' }],
  frontBack: [
    { suffix: '', row: 'front' },
    { suffix: ':rear', row: 'rear' },
  ],
  upperLower: [
    { suffix: '', level: 'upper' },
    { suffix: ':lower', level: 'lower' },
  ],
  both: [
    { suffix: '', row: 'front', level: 'upper' },
    { suffix: ':rear', row: 'rear', level: 'upper' },
    { suffix: ':lower', row: 'front', level: 'lower' },
    { suffix: ':lower-rear', row: 'rear', level: 'lower' },
  ],
};

export function railSlots(arrangement: RailInsert['arrangement']): readonly RailSlot[] {
  return slots[arrangement ?? 'single'];
}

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
  /** Wolna wysokość pod rurą do dolnej granicy danego poziomu. */
  readonly hangingHeight: number;
  readonly hangingDepth?: number;
  readonly row?: RailSlot['row'];
  readonly level?: RailSlot['level'];
  readonly requiredDepth?: number;
  readonly requiredHeight?: number;
}

/** Gniazda łączymy z bokami, a górny punkt mocowania każdej podpory pośredniej z fizyczną płytą. */
export function attachRailSupports(
  fittings: readonly HardwarePlacement[],
  rails: readonly InteriorRail[],
  panels: readonly Panel[],
  catalog: Catalog,
  diagnostics: Diagnostic[],
) {
  const railsByKey = new Map(rails.map((rail) => [rail.key, rail]));
  const ceilings = panels
    .filter((p) => p.role === 'top' || p.role === 'fixedShelf')
    .map((p) => ({ key: p.key, box: panelWorldBox(p.placement, p) }));
  const unsupported = new Set<PartKey>();
  const walls = panels
    .filter((p) => p.role === 'sideLeft' || p.role === 'sideRight' || p.role === 'partition')
    .map((p) => ({ key: p.key, box: panelWorldBox(p.placement, p) }));
  const missing = new Set<PartKey>();
  const atEdge = new Map<PartKey, InteriorRail>();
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
    const candidates = walls.filter(
      ({ box: { min, max } }) =>
        (Math.abs(x - min.x) <= CONTACT_TOL || Math.abs(x - max.x) <= CONTACT_TOL) &&
        y >= min.y &&
        y <= max.y &&
        z >= min.z &&
        z <= max.z,
    );
    const geometry = railsByKey.get(rail);
    const section = geometry?.row || geometry?.level ? geometry : undefined;
    const wall = section
      ? candidates.find(
          ({ box: { min, max } }) =>
            y - section.height / 2 >= min.y - EPS &&
            y + section.height / 2 <= max.y + EPS &&
            z - section.width / 2 >= min.z - EPS &&
            z + section.width / 2 <= max.z + EPS,
        )
      : candidates[0];
    if (wall) return { ...fitting, assembly: { action: 'rail', parts: [rail, wall.key] } };
    if (section && candidates.length) atEdge.set(rail, section);
    else missing.add(rail);
    return fitting;
  });
  for (const { key, cellId, width, height } of atEdge.values())
    diagnostics.push({
      ruleId: 'layout.railSupportEdge',
      key: 'layout.railSupportEdge',
      severity: 'error',
      params: { width, height },
      targets: { parts: [key], nodes: [cellId] },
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
      readonly rails: readonly InteriorRail[];
      readonly linear: readonly LinearPart[];
      readonly hardware: readonly HardwarePlacement[];
    }
  | { readonly ok: false; readonly diagnostic: Diagnostic };

interface RailInput {
  readonly prefix: string;
  readonly cellId: string;
  readonly insert: RailInsert;
  readonly bounds: Box3;
  readonly catalog: Catalog;
  readonly precision: Precision;
}

/** Oba rzędy korzystają ze światła po odjęciu stref drzwi. Każdy drążek ma własne mocowania. */
export function solveRails(input: RailInput): RailResult {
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
  const defaultOffset =
    supports && hanger?.kind === 'railSupport' && hanger.topGap !== undefined
      ? hanger.topGap + profile.h / 2
      : system.axisBelowShelf;
  const group = railSlots(insert.arrangement);
  const stacked = group.some(({ level }) => level === 'lower');
  const depthRows = group.some(({ row }) => row === 'rear');
  if (supports && stacked) return fail('layout.railLowerSupport', { width, limit: system.maxSpanWithoutSupport });
  if (supports && insert.axisBelowTop !== undefined && Math.abs(insert.axisBelowTop - defaultOffset) > EPS)
    return fail('layout.railSupportHeight', { offset: defaultOffset });

  const upperOffset = insert.axisBelowTop ?? defaultOffset;
  const rowDepth = (max.z - min.z) / (depthRows ? 2 : 1);
  // Każdy poziom dostaje tę samą wolną wysokość pod rurą, także po zmianie położenia górnego drążka.
  const splitY = (min.y + max.y + defaultOffset - upperOffset) / 2;
  const positions = group.map((slot) => {
    const ceiling = slot.level === 'lower' ? splitY : max.y;
    const floor = slot.level === 'upper' ? splitY : min.y;
    const y = ceiling - (slot.level === 'lower' ? defaultOffset : upperOffset);
    const z =
      slot.row === 'rear' ? min.z + rowDepth / 2 : slot.row === 'front' ? max.z - rowDepth / 2 : (min.z + max.z) / 2;
    return { slot, y, z, ceiling, hangingHeight: y - profile.h / 2 - floor };
  });
  if (
    length <= 0 ||
    profile.w > rowDepth + EPS ||
    positions.some(({ y, ceiling, hangingHeight }) => hangingHeight < -EPS || y + profile.h / 2 > ceiling + EPS)
  ) {
    return fail('layout.railDimensions');
  }

  const midX = (min.x + max.x) / 2;
  const rails: InteriorRail[] = [];
  const linear: LinearPart[] = [];
  const hardware: HardwarePlacement[] = [];
  for (const { slot, y, z, hangingHeight } of positions) {
    const key = `${prefix}/rail:${insert.id}${slot.suffix}`;
    const assembly = { action: 'rail', parts: [key] } as const;
    rails.push({
      key,
      cellId,
      systemId: system.id,
      from: { x: midX - length / 2, y, z },
      to: { x: midX + length / 2, y, z },
      section: profile.section,
      width: profile.w,
      height: profile.h,
      hangingHeight,
      ...(slot.row && { row: slot.row, hangingDepth: rowDepth }),
      ...(slot.level && { level: slot.level }),
      ...(insert.garmentDepth !== undefined && { requiredDepth: insert.garmentDepth }),
      ...(insert.garmentHeight !== undefined && { requiredHeight: insert.garmentHeight }),
    });
    linear.push({ key, itemId: system.profileItemId, length });
    hardware.push(
      { itemId: system.endSupportItemId, position: { x: min.x, y, z }, assembly },
      { itemId: system.endSupportItemId, position: { x: max.x, y, z }, assembly },
    );
    for (let i = 1; i <= supports; i++) {
      hardware.push({
        itemId: system.centreSupportItemId,
        position: { x: min.x + (width * i) / (supports + 1), y: max.y, z },
        assembly,
      });
    }
  }
  return { ok: true, rails, linear, hardware };
}
