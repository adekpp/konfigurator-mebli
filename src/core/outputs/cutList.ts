import type { Catalog } from '@/core/catalog/types';
import type { Hole, Panel, PartKey } from '@/core/engine/types';
import { faceTowards, type PanelEdge } from '@/core/geometry/panelFrame';
import { describeGroove } from './grooves';
import { PANEL_NAMES } from './labels';
import type { CutListRow } from './types';

type CutItem = Omit<CutListRow, 'lp' | 'labels' | 'partKeys' | 'unit' | 'name' | 'qty'>;

interface CutGroup {
  readonly spec: CutItem;
  readonly partKeys: PartKey[];
  readonly names: Set<string>;
  readonly units: Set<string>;
}

const ROLE_ORDER: Readonly<Record<Panel['role'], number>> = {
  sideLeft: 0,
  sideRight: 0,
  top: 1,
  bottom: 1,
  plinthFront: 2,
  plinthRear: 2,
  partition: 3,
  fixedShelf: 4,
  adjShelf: 5,
  slidingFilling: 6,
  hingedLeft: 6,
  hingedRight: 6,
  back: 7,
  drawerLeft: 8,
  drawerRight: 8,
  drawerFront: 9,
  drawerFacade: 9,
  drawerBack: 9,
  drawerBottom: 10,
  drawerSpacer: 11,
  nicheFiller: 12,
  nicheReturn: 13,
  nicheHeader: 14,
  nicheFascia: 15,
};

function serviceKey(hole: Hole): string {
  return JSON.stringify([hole.face, hole.x, hole.y, hole.z, hole.dia, hole.depth, hole.cb?.dia, hole.cb?.depth]);
}

function forService(panel: Panel): readonly Hole[] {
  return panel.machining
    .filter((hole) => hole.by === 'service')
    .map((hole) => ({ hole, key: serviceKey(hole) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ hole }) => hole);
}

/** Wymiar do cięcia w mm, pomniejszony o grubość faktycznie wybranych obrzeży (ADR 0004). */
export function cutDimensions(panel: Panel, catalog: Catalog): { cutL: number; cutW: number } | undefined {
  const thickness = (edge: PanelEdge) => {
    const id = panel.edges[edge];
    return id === undefined ? 0 : catalog.edgeBand(id)?.t;
  };
  const d1 = thickness('D1');
  const d2 = thickness('D2');
  const s1 = thickness('S1');
  const s2 = thickness('S2');
  if (d1 === undefined || d2 === undefined || s1 === undefined || s2 === undefined) return undefined;
  const blank = panel.scribeBlank ?? panel;
  return { cutL: blank.l - (s1 + s2), cutW: blank.w - (d1 + d2) };
}

function cutSpecification(panel: Panel, catalog: Catalog): CutItem | undefined {
  const board = catalog.board(panel.boardId);
  if (!board) return undefined;
  const serviceOps = forService(panel);
  const grain = panel.grain ?? board.grain;
  const edges = {
    D1: panel.edges.D1 ?? null,
    D2: panel.edges.D2 ?? null,
    S1: panel.edges.S1 ?? null,
    S2: panel.edges.S2 ?? null,
  };

  // Obrót formatki wokół osi W zamienia S1 i S2 oraz lica A i B. Jest dopuszczalny tylko dla dwóch
  // równoważnych lic, bez zadanego kierunku słojów i bez obróbek, które ma wykonać hurtownia.
  if (
    board.interchangeableFaces &&
    !grain &&
    serviceOps.length === 0 &&
    !panel.grooves?.length &&
    edges.S2 &&
    (edges.S1 === null || edges.S2 < edges.S1)
  ) {
    [edges.S1, edges.S2] = [edges.S2, edges.S1];
  }

  const dimensions = cutDimensions(panel, catalog);
  if (!dimensions) return undefined;
  const faceNote =
    board.interchangeableFaces === false &&
    (panel.role === 'hingedLeft' || panel.role === 'hingedRight' || panel.role === 'drawerFacade')
      ? `Lico ${faceTowards(panel.placement.axes, '+z')} przeznacz na widoczną stronę frontu.`
      : '';
  const machiningNote = panel.scribeBlank
    ? `Półfabrykat z naddatkiem do trasowania ${panel.scribeBlank.l} × ${panel.scribeBlank.w} mm. Dopasuj do ściany lub sufitu na miejscu.`
    : panel.grooves?.some((g) => g.by === 'diy')
      ? panel.grooves
          .filter((g) => g.by === 'diy')
          .map((g) => `Do wykonania po odbiorze: ${describeGroove(g, panel.l)}`)
          .join(' | ')
      : panel.lengthLimits
        ? `Gotowe L ${panel.lengthLimits.min.toLocaleString('pl-PL', { maximumFractionDigits: 3 })}–${panel.lengthLimits.max.toLocaleString('pl-PL', { maximumFractionDigits: 3 })} mm przy zmierzonym świetle prowadnic`
        : panel.fitTolerance === undefined
          ? ''
          : `wymiar krytyczny ±${String(panel.fitTolerance).replace('.', ',')}`;
  return {
    ...edges,
    ...dimensions,
    boardId: board.id,
    tNom: board.tNom,
    t: panel.t,
    l: panel.l,
    w: panel.w,
    grain,
    serviceOps,
    ...(panel.grooves?.some((g) => g.by === 'service') && {
      serviceGrooves: panel.grooves.filter((g) => g.by === 'service'),
    }),
    notes: [faceNote, machiningNote].filter(Boolean).join(' '),
  };
}

function groupKey(row: CutItem): string {
  return JSON.stringify([
    row.boardId,
    row.t,
    row.l,
    row.w,
    row.grain,
    row.D1,
    row.D2,
    row.S1,
    row.S2,
    row.serviceOps.map(serviceKey),
    row.notes,
    row.serviceGrooves,
  ]);
}

export function buildCutList(
  panels: readonly Panel[],
  catalog: Catalog,
  identities: ReadonlyMap<PartKey, { readonly label: string; readonly unit: string }>,
): readonly CutListRow[] {
  const groups = new Map<string, CutGroup>();
  for (const panel of panels.toSorted((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role])) {
    const spec = cutSpecification(panel, catalog);
    if (!spec) continue;
    const key = groupKey(spec);
    let group = groups.get(key);
    if (!group) {
      group = { spec, partKeys: [], names: new Set(), units: new Set() };
      groups.set(key, group);
    }
    group.partKeys.push(panel.key);
    group.names.add(PANEL_NAMES[panel.role]);
    const unit = identities.get(panel.key)?.unit;
    if (unit) group.units.add(unit);
  }

  return [...groups.values()].map(({ spec, partKeys, names, units }, index) => ({
    ...spec,
    lp: index + 1,
    partKeys,
    labels: partKeys.map((key) => identities.get(key)?.label ?? key),
    name: [...names].join(' / '),
    unit: [...units].join(', '),
    qty: partKeys.length,
  }));
}
