import type { CarcassModule, HardwarePlacement } from '@/core/engine/types';
import { axisOf } from '@/core/geometry/axis6';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { AXES, type Axis, type Box3, type Vec3 } from '@/core/geometry/vec';
import type { FurnitureUnit } from '@/core/model/schema';
import { hasRearSlidingFront } from '@/core/model/traverse';
import { CONTACT_TOL } from '@/core/numeric/tolerance';
import type { UnitSteps } from './steps';
import type { AssemblyBlocker } from './types';

export type Upright = NonNullable<FurnitureUnit['construction']['assembly']>;

export function uprightBlock(unitId: string, key: string, message: string): AssemblyBlocker {
  return { unitId, reason: 'unsupported', diagnosticKeys: [`assembly.upright.${key}`], message };
}

export function uprightSite(unit: FurnitureUnit, ceiling: number | undefined) {
  const a = unit.construction.assembly;
  if (a?.mode !== 'upright') return;
  const rearDoors = hasRearSlidingFront(unit);
  const fail = (key: string, message: string) => uprightBlock(unit.id, key, message);
  if (ceiling === undefined)
    return fail(
      'ceiling',
      'Zmierz najniższą wysokość sufitu na stanowisku i całej drodze przesunięcia. Wpisz ją w wymiarach.',
    );
  if (
    a.leftSpace === undefined ||
    a.rightSpace === undefined ||
    a.rearSpace === undefined ||
    a.toolSpace === undefined ||
    (!rearDoors && a.anchorSpace === undefined) ||
    a.rearWorkingDepth === undefined
  )
    return fail(
      'measure',
      rearDoors
        ? 'Wpisz prześwity przy bokach i z tyłu oraz miejsce na pracę z tyłu i wkręcenie łącznika.'
        : 'Wpisz prześwity przy bokach i z tyłu oraz zmierzone miejsce na pracę z tyłu, wkręcenie łącznika i zamocowanie kątownika.',
    );
  if (a.rearSpace < a.rearWorkingDepth)
    return fail(
      'rear',
      `Za korpusem masz ${a.rearSpace} mm. Do kontroli przekątnych i pracy od tyłu przed dosunięciem potrzeba według pomiaru ${a.rearWorkingDepth} mm. Wybierz inne stanowisko.`,
    );
  if (unit.bodies.some((b) => b.tiers.length > 1) && a.liftOverhead === undefined)
    return fail(
      'lift',
      'Zmierz wysokość osprzętu nad unoszoną nadstawką. Dla sprzętu całkowicie pod ładunkiem wpisz 0 mm.',
    );
  if (!rearDoors && unit.construction.wallFixing === false)
    return fail(
      'anchor',
      'Montaż pionowy wymaga stabilizacji tymczasowej oraz końcowego zamocowania do ściany. Włącz mocowanie i dobierz kotwy do podłoża.',
    );
  if (!a.siteReady)
    return fail(
      'site',
      rearDoors
        ? 'Sprawdź na miejscu stateczność podpór i stężeń, dostęp do uzgodnionych mocowań oraz drogę przemieszczania. Potwierdź te warunki w ustawieniach montażu.'
        : 'Sprawdź na miejscu stateczność podpór i stężeń, dostęp do kotew w docelowym położeniu oraz drogę przemieszczania. Potwierdź te warunki w ustawieniach montażu.',
    );
}

function obstruction(
  occupied: ReadonlyMap<string, Box3>,
  host: string,
  p: Vec3,
  axis: Axis,
  positive: boolean,
  limit: number,
) {
  let gap = limit;
  let key: string | undefined;
  for (const [part, bounds] of occupied) {
    if (
      part === host ||
      !AXES.every(
        (other) =>
          other === axis ||
          (p[other] >= bounds.min[other] - CONTACT_TOL && p[other] <= bounds.max[other] + CONTACT_TOL),
      )
    )
      continue;
    const distance = positive ? bounds.min[axis] - p[axis] : p[axis] - bounds.max[axis];
    if (distance >= -CONTACT_TOL && distance < gap) {
      gap = Math.max(0, distance);
      key = part;
    }
  }
  return { gap, key };
}

/** Dostęp od obu wnętrz po osadzeniu modułu; punkt w BOM jest w płaszczyźnie styku. */
export function couplingAccess(plan: UnitSteps, facts: readonly HardwarePlacement[], required: number) {
  const occupied = new Map(
    [...plan.panels.values()].filter((p) => plan.fitted.has(p.key)).map((p) => [p.key, panelWorldBox(p.placement, p)]),
  );
  for (const f of facts) {
    for (const [i, key] of f.assembly.parts.entries()) {
      const box = occupied.get(key),
        panel = plan.panels.get(key);
      if (!box || !panel) return uprightBlock(plan.unitId, 'couple', 'Brakuje dostępnego lica do skręcenia korpusów.');
      const axis = axisOf(panel.placement.axes.n),
        positive = i === 1;
      const p = { ...f.position, [axis]: positive ? box.max[axis] : box.min[axis] };
      const hit = obstruction(occupied, key, p, axis, positive, required);
      if (hit.key)
        return uprightBlock(
          plan.unitId,
          'couple',
          `Łącznik na ${plan.labels[key]} wymaga ${required} mm od strony wnętrza. ${plan.labels[hit.key]} ogranicza dostęp do ${Number(hit.gap.toFixed(2))} mm po ustawieniu korpusów.`,
        );
    }
  }
}

/** Wolny odcinek od łba konfirmatu wzdłuż osi wkręcania. */
export function screwAccess(
  plan: UnitSteps,
  joint: HardwarePlacement,
  m: CarcassModule,
  ceiling: number,
  a: Upright,
  occupied: ReadonlyMap<string, Box3>,
): AssemblyBlocker | undefined {
  const host = plan.panels.get(joint.assembly.parts[0] ?? '');
  if (!host)
    return uprightBlock(plan.unitId, 'joint', 'Brakuje płyty z otworem przelotowym dla wskazanego połączenia.');
  const item = plan.catalog.item(joint.itemId);
  if (item?.kind !== 'fastener' || item.fastener !== 'confirmat')
    return uprightBlock(plan.unitId, 'connector', 'Ten łącznik wymaga odrębnej procedury montażu w pionie.');
  const axis = axisOf(host.placement.axes.n);
  const box = panelWorldBox(host.placement, host);
  const p = joint.position;
  const positive = Math.abs(p[axis] - box.max[axis]) < Math.abs(p[axis] - box.min[axis]);
  const support = a.supportHeight ?? 0;
  const limit =
    axis === 'y'
      ? positive
        ? ceiling - support - (p.y - m.bounds.min.y)
        : support + p.y - m.bounds.min.y
      : positive
        ? (a.rightSpace ?? 0) + m.bounds.max.x - p.x
        : (a.leftSpace ?? 0) + p.x - m.bounds.min.x;
  const { gap, key } = obstruction(occupied, host.key, p, axis, positive, limit);
  const obstacle = key
    ? (plan.labels[key] ?? key)
    : axis === 'y'
      ? positive
        ? 'sufit'
        : 'posadzka'
      : 'przeszkoda przy boku stanowiska';
  const required = Math.max(a.toolSpace ?? 0, item.l);
  if (gap + 1e-6 < required)
    return uprightBlock(
      plan.unitId,
      'screw',
      `Dostęp do konfirmatu na ${plan.labels[host.key]} ogranicza ${obstacle}: wolne ${Number(gap.toFixed(2))} mm, wymagane ${required} mm. Zmień podparcie, narzędzie lub stanowisko i ponownie sprawdź prześwit.`,
    );
}
