import { MODULE_HEAD_CLEARANCE } from '@/core/engine/joints/moduleContacts';
import type { BuildGeometry, CarcassModule } from '@/core/engine/types';
import { boxSize } from '@/core/geometry/vec';
import type { FurnitureUnit } from '@/core/model/schema';
import { hasRearSlidingFront } from '@/core/model/traverse';
import { moduleCode } from '@/core/outputs/labels';
import { planAnchors, planCarcass } from './carcass';
import { planDrilling, planPremount } from './preparation';
import { UnitSteps } from './steps';
import type { AssemblyBlocker } from './types';
import { couplingAccess } from './upright';

/** Droga tej procedury: pionowy korpus przechodzi 25 mm nad podporą i opada na nią pionowo. */
const SEATING_TRAVEL = 25;

export function moduleClearance(
  unit: FurnitureUnit,
  modules: readonly CarcassModule[],
  ceiling: number | undefined,
): AssemblyBlocker | undefined {
  for (const module of modules) {
    const code = moduleCode(unit, module.bodyIndex, module.tierIndex);
    const { x: w, z: d } = boxSize(module.bounds);
    const turn = Math.ceil(Math.hypot(w, d));
    if (
      unit.construction.assembly?.mode !== 'upright' &&
      unit.construction.connector?.systemId !== 'minifix-15-m200' &&
      ceiling !== undefined &&
      turn > ceiling
    ) {
      return {
        unitId: unit.id,
        reason: 'standUp',
        diagnosticKeys: ['assembly.turnClearance'],
        message: `Obrót ${code} z boku na front wymaga co najmniej ${turn} mm. Wysokość pomieszczenia wynosi ${ceiling} mm. Sprawdź inną metodę montażu.`,
      };
    }
    if (module.tierIndex === 0) continue;
    if (unit.construction.wallFixing === false && !hasRearSlidingFront(unit)) {
      return {
        unitId: unit.id,
        reason: 'unsupported',
        diagnosticKeys: ['wallFixing'],
        message: `Dla nadstawki ${code} zaplanuj trwałe zabezpieczenie zabudowy przed przewróceniem. Włącz mocowanie do ściany lub przygotuj odrębny projekt zabezpieczenia.`,
      };
    }
    const liftOverhead =
      unit.construction.assembly?.mode === 'upright' ? (unit.construction.assembly.liftOverhead ?? 0) : 0;
    const required = module.bounds.max.y + SEATING_TRAVEL + liftOverhead;
    if (ceiling === undefined || ceiling < required) {
      return {
        unitId: unit.id,
        reason: 'standUp',
        diagnosticKeys: ['assembly.liftClearance'],
        message: `Do osadzenia ${code} potrzeba ${Math.ceil(required)} mm wysokości: górna krawędź ${module.bounds.max.y} mm i ${SEATING_TRAVEL} mm uniesienia nad podporą${liftOverhead ? ` oraz ${liftOverhead} mm na osprzęt` : ''}. ${ceiling === undefined ? 'Zmierz sufit i wpisz wysokość w projekcie.' : `Zmierzony sufit: ${ceiling} mm. Zmień wysokość albo zaplanuj inną metodę montażu.`}`,
      };
    }
  }
}

export function planModules(
  plan: UnitSteps,
  unit: FurnitureUnit,
  result: BuildGeometry,
  modules: readonly CarcassModule[],
  ceiling: number | undefined,
): boolean | AssemblyBlocker {
  const ordered = modules.toSorted((a, b) => a.tierIndex - b.tierIndex || a.bodyIndex - b.bodyIndex);
  const seated = new Set<string>();
  for (const m of ordered) {
    const code = moduleCode(unit, m.bodyIndex, m.tierIndex);
    const prefix = `${m.partPrefix}/`;
    const panels = [...plan.panels.values()].filter((p) => p.key.startsWith(prefix));
    const linear = result.linear.filter((p) => p.key.startsWith(prefix));
    const work = new UnitSteps(unit.id, plan.catalog, panels, linear, [], plan.labels, {
      parent: plan,
      prefix: m.partPrefix,
      code,
    });
    planDrilling(work);
    planPremount(work);
    const carcass = planCarcass(work, unit, ceiling, m);
    if (carcass !== true) return carcass;
    const frame = panels.filter((p) => ['sideLeft', 'sideRight', 'top', 'bottom'].includes(p.role)).map((p) => p.key);
    const below = ordered.find((other) => other.bodyIndex === m.bodyIndex && other.tierIndex === m.tierIndex - 1);
    const support = below && `${below.partPrefix}/top`;
    if (support && !seated.has(support)) return false;
    plan.add('P6', {
      key: below ? 'seatUpper' : 'positionBase',
      token: m.tierId,
      action: below ? 'seat' : 'level',
      title: below
        ? `Osadź nadstawkę ${code} na ${moduleCode(unit, below.bodyIndex, below.tierIndex)}`
        : `Ustaw i wypoziomuj ${code}`,
      instruction: below
        ? `Sprawdź stabilizację dolnego korpusu oraz nośność podparcia. Dostępny prześwit nad docelowym wieńcem: ${(ceiling ?? 0) - m.bounds.max.y} mm. Podnośnik z dobranym osprzętem ma utrzymać korpus pionowo podczas przenoszenia ${SEATING_TRAVEL} mm nad podporą i opuszczania. Sprawdź obwiednię sprzętu, dostęp z przodu i sposób wyjęcia osprzętu. Wyłącz strefę pod ładunkiem. Utrzymaj stabilizację do osadzenia, połączenia i zabezpieczenia.`
        : 'Ustaw dolny korpus na nośnej, równej posadzce w jego docelowym miejscu. Sprawdź poziom wieńca w obu kierunkach i pion boków. Utrzymaj niezależną stabilizację przed przewróceniem do połączenia korpusów i zamocowania zabudowy.',
      context: support ? [...frame, support] : frame,
      tools: below ? ['handling', 'level'] : ['level'],
      warnings: ['twoPersons'],
    });
    for (const key of frame) seated.add(key);
    const ready = plan.facts('couple', (f) => f.assembly.parts.every((key) => seated.has(key)));
    if (unit.construction.assembly?.mode === 'upright' && ready.length) {
      const blocked = couplingAccess(plan, ready, unit.construction.assembly.toolSpace ?? 0);
      if (blocked) return blocked;
    }
    if (
      support &&
      !ready.some((f) => f.assembly.parts.includes(support) && f.assembly.parts.includes(`${prefix}bottom`))
    )
      return false;
    if (m.bodyIndex > 0 && m.tierIndex === 0 && !ready.some((f) => f.assembly.parts.includes(`${prefix}side:L`)))
      return false;
    for (const facts of Map.groupBy(ready, (f) => f.assembly.parts.join('|')).values()) {
      const joint = facts[0]?.assembly.parts;
      if (joint?.length !== 2) return false;
      const labels = joint.map((key) => plan.labels[key]).join(' i ');
      const drawerCheck = result.interiors.some((i) => i.unitId === unit.id && i.drawers.length > 0)
        ? ` Przy szufladach zmierz wystawanie łba i tulei ponad lico. W projekcie przeznaczono na nie ${MODULE_HEAD_CLEARANCE} mm. Po włożeniu skrzynki sprawdź luz na całej drodze wysuwu.`
        : '';
      plan.add('P7', {
        key: 'couple',
        token: joint.join(':'),
        action: 'attach',
        title: `Połącz ${labels}`,
        instruction:
          'Utrzymuj korpusy na stabilnym podparciu. Wyrównaj przednie krawędzie, sprawdź pion i poziom oraz pokrycie otworów z kart. Zapewnij dostęp od obu lic połączenia, włóż tuleje i skręć pokazane płyty łącznikami meblowymi według instrukcji producenta. Sprawdź każdy punkt przed zwolnieniem stabilizacji.' +
          drawerCheck,
        context: joint,
        facts,
        tools: ['level', 'driver'],
        view: 'detail',
      });
    }
    if (m.tierIndex === (unit.bodies[m.bodyIndex]?.tiers.length ?? 0) - 1 && !planAnchors(work, unit)) return false;
  }
  return true;
}
