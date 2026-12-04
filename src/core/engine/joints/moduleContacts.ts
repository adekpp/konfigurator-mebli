import { EPS } from '@/core/numeric/tolerance';
import type { CarcassModule } from '../types';
import type { PlacedPanel } from './contact';

/** Rezerwa konstrukcji na wystający łeb lub tuleję na odsłoniętym licu. */
export const MODULE_HEAD_CLEARANCE = 6;

/** Możliwe pary ścian wewnątrz jednego mebla. Rzeczywisty styk zależy jeszcze od położenia płyt. */
export function* moduleContacts(modules: readonly CarcassModule[], byKey: ReadonlyMap<string, PlacedPanel>) {
  const columns = Map.groupBy(modules, (module) => module.bodyIndex);
  for (const a of modules) {
    const above = columns.get(a.bodyIndex)?.find((b) => b.tierIndex === a.tierIndex + 1);
    if (above) {
      const first = byKey.get(`${a.partPrefix}/top`);
      const second = byKey.get(`${above.partPrefix}/bottom`);
      if (first && second) yield { axis: 'y' as const, first, second };
    }
    const first = byKey.get(`${a.partPrefix}/side:R`);
    if (!first) continue;
    for (const b of columns.get(a.bodyIndex + 1) ?? []) {
      if (Math.min(a.bounds.max.y, b.bounds.max.y) - Math.max(a.bounds.min.y, b.bounds.min.y) <= EPS) continue;
      const second = byKey.get(`${b.partPrefix}/side:L`);
      if (second) yield { axis: 'x' as const, first, second };
    }
  }
}
