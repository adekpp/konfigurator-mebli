import type { Catalog } from '@/core/catalog/types';
import type { Vec3 } from '@/core/geometry/vec';
import { CONTACT_TOL } from '@/core/numeric/tolerance';
import type { CarcassModule, Diagnostic, HardwarePlacement, Hole, Panel } from '../types';
import { type PlacedPanel, placed } from './contact';
import { canDrill, drill } from './holes';
import { moduleContacts } from './moduleContacts';

type JointAxis = 'x' | 'y';
type Pair = readonly [PlacedPanel, PlacedPanel];

function freeAccess(at: Vec3, axis: JointAxis, pair: Pair, nearby: readonly PlacedPanel[]): boolean {
  // Rezerwa projektu na łeb i dostęp od wnętrza. Żadna stała płyta nie może zakryć połączenia.
  const [first, second] = pair;
  return !nearby.some(({ panel, box }) => {
    if (panel === first.panel || panel === second.panel) return false;
    if (box.max[axis] < first.box.min[axis] - 75 || box.min[axis] > second.box.max[axis] + 75) return false;
    const across = axis === 'x' ? 'y' : 'x';
    return (
      at[across] >= box.min[across] - 12 &&
      at[across] <= box.max[across] + 12 &&
      at.z >= box.min.z - 12 &&
      at.z <= box.max.z + 12
    );
  });
}

function jointHoles(
  pair: Pair,
  axis: JointAxis,
  nearby: readonly PlacedPanel[],
  dia: number,
  holes: Map<string, Hole[]>,
) {
  const [a, b] = pair;
  const between = axis === 'x' ? 'y' : 'x';
  const range = (key: 'x' | 'y' | 'z') => ({
    min: Math.max(a.box.min[key], b.box.min[key]),
    max: Math.min(a.box.max[key], b.box.max[key]),
  });
  const width = range(between);
  const depth = range('z');
  if (width.max - width.min < 50 || depth.max - depth.min < 50) return undefined;
  const ah = [...(holes.get(a.panel.key) ?? a.panel.machining)];
  const bh = [...(holes.get(b.panel.key) ?? b.panel.machining)];
  const points: Vec3[] = [];
  const spec = { dia, depth: 'through' as const, purpose: 'moduleConnector' };
  // Po jednym dostępnym miejscu w każdej ćwiartce styku, w razie kolizji przechodzimy w głąb pola.
  for (const right of [false, true]) {
    for (const front of [false, true]) {
      let found = false;
      for (const u of [0.2, 0.3, 0.4]) {
        for (const v of [0.22, 0.32, 0.42]) {
          const at = { x: 0, y: 0, z: depth.min + (front ? 1 - v : v) * (depth.max - depth.min) };
          at[axis] = a.box.max[axis];
          at[between] = width.min + (right ? 1 - u : u) * (width.max - width.min);
          if (points.some((p) => Math.hypot(p[between] - at[between], p.z - at.z) < 24)) continue;
          if (!freeAccess(at, axis, pair, nearby)) continue;
          const first = drill(a.panel, 'A', at, spec);
          const second = drill(b.panel, 'A', at, spec);
          if (!freeBore(a.panel, first, ah) || !freeBore(b.panel, second, bh)) continue;
          ah.push(first);
          bh.push(second);
          points.push(at);
          found = true;
          break;
        }
        if (found) break;
      }
      if (!found) return undefined;
    }
  }
  holes.set(a.panel.key, ah);
  holes.set(b.panel.key, bh);
  return points;
}

function freeBore(panel: Panel, hole: Hole, existing: readonly Hole[]): boolean {
  // canDrill dopuszcza powtórzenie identycznej obróbki. Osobna śruba wymaga wolnego otworu.
  return (
    !existing.some((h) => h.face === hole.face && h.x === hole.x && h.y === hole.y) && canDrill(panel, hole, existing)
  );
}

/** Łączy wyłącznie rzeczywiste, stykające się powierzchnie dwóch odrębnych korpusów tego samego mebla. */
export function joinModules(modules: readonly CarcassModule[], panels: readonly Panel[], catalog: Catalog) {
  const holes = new Map<string, Hole[]>();
  const hardware: HardwarePlacement[] = [];
  const diagnostics: Diagnostic[] = [];
  const items = catalog.data.hardware.filter((item) => item.kind === 'moduleConnector');
  for (const [unitId, group] of Map.groupBy(modules, (m) => m.unitId)) {
    if (group.length < 2) continue;
    const byKey = new Map(panels.filter((p) => p.key.startsWith(`${unitId}/`)).map((p) => [p.key, placed(p)]));
    const nearby = [...byKey.values()].filter(({ panel }) => panel.role !== 'slidingFilling');
    for (const { first, second, axis } of moduleContacts(group, byKey)) {
      const thick = first.panel.t + second.panel.t;
      const item = items.find((item) => thick >= item.minGrip && thick <= item.maxGrip);
      const points =
        item && Math.abs(first.box.max[axis] - second.box.min[axis]) <= CONTACT_TOL
          ? jointHoles([first, second], axis, nearby, item.holeDia, holes)
          : undefined;
      const parts = [first.panel.key, second.panel.key];
      if (!item || !points) {
        const key = item ? 'module.fit' : 'module.grip';
        diagnostics.push({ ruleId: key, key, severity: 'error', params: { thick }, targets: { parts } });
        continue;
      }
      for (const position of points)
        hardware.push({ itemId: item.id, position, assembly: { action: 'couple', parts } });
    }
  }
  return {
    panels: panels.map((p) => (holes.has(p.key) ? { ...p, machining: holes.get(p.key) ?? p.machining } : p)),
    hardware,
    diagnostics,
  };
}
