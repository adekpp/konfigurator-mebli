import type { Catalog } from '@/core/catalog/types';
import type { BuildGeometry, Diagnostic } from '@/core/engine/types';
import type { FurnitureUnit, Project } from '@/core/model/schema';
import { hasRearSlidingFront, iterateUnitNodes } from '@/core/model/traverse';
import { moduleCode } from '@/core/outputs/labels';
import { installAccessories } from './accessories';
import { planCarcass, planInterior } from './carcass';
import { assembleDrawers, installDrawers } from './drawers';
import { collectFronts, planFrontInstallation, planLeaves } from './fronts';
import { hangHinged, prepareHingedLeaves } from './hinged';
import { moduleClearance, planModules } from './modules';
import { planNicheTrim } from './niche';
import { planDrilling, planPremount } from './preparation';
import { UnitSteps } from './steps';
import type { AssemblyBlocker, AssemblyPlan, AssemblyStep } from './types';
import { uprightBlock, uprightSite } from './upright';

function unitDiagnostics(unit: FurnitureUnit, result: BuildGeometry): Diagnostic[] {
  const nodes = new Set([unit.id, ...unit.fronts.map((front) => front.id)]);
  for (const body of unit.bodies) {
    nodes.add(body.id);
    for (const tier of body.tiers) nodes.add(tier.id);
  }
  for (const node of iterateUnitNodes(unit)) {
    nodes.add(node.id);
    if (node.kind === 'split') for (const divider of node.dividers) nodes.add(divider.id);
    else if (node.insert) nodes.add(node.insert.id);
  }
  return result.diagnostics.filter(
    ({ targets }) =>
      (!targets.parts?.length && !targets.nodes?.length) ||
      targets.nodes?.some((key) => nodes.has(key)) ||
      targets.parts?.some((key) => key.startsWith(`${unit.id}/`)),
  );
}

function blocker(
  unit: FurnitureUnit,
  reason: AssemblyBlocker['reason'],
  diagnosticKeys: readonly string[],
  message: string,
): AssemblyBlocker {
  return { unitId: unit.id, reason, diagnosticKeys, message };
}

function planUnit(
  unit: FurnitureUnit,
  ceiling: number | undefined,
  catalog: Catalog,
  result: BuildGeometry,
  labels: Readonly<Record<string, string>>,
): AssemblyStep[] | AssemblyBlocker {
  const diagnostics = unitDiagnostics(unit, result);
  const upright = unit.construction.assembly?.mode === 'upright';
  const height = diagnostics.find((d) => d.key === 'upright.height');
  if (height)
    return blocker(
      unit,
      'standUp',
      [height.key],
      `Montaż pionowy potrzebuje co najmniej ${height.params.required} mm na stanowisku i w docelowym miejscu; zmierzony sufit ma ${height.params.ceiling} mm.`,
    );
  const low = diagnostics.find((d) => d.ruleId === 'standUp');
  if (low) {
    return blocker(
      unit,
      'standUp',
      [low.key],
      `Przy wysokości sufitu ${low.params.ceiling} mm postawienie korpusu wymaga ${Math.ceil(Number(low.params.required))} mm. Obniż szafę lub przygotuj osobno rozwiązanie montażu na stojąco.`,
    );
  }
  const errors = [...new Set(diagnostics.filter((d) => d.severity === 'error').map((d) => d.key))];
  const invalidFilling = diagnostics.find((d) => d.key === 'sliding.frameMaterial');
  if (invalidFilling) {
    const { leaf, section, id } = invalidFilling.params;
    return blocker(
      unit,
      'buildError',
      errors,
      `Skrzydło ${leaf}, wypełnienie ${section}: sprawdź materiał „${id}”. Rama wymaga zgodnej płyty 16/18 mm lub tafli 4 mm wybranego rodzaju.`,
    );
  }
  if (errors.includes('sliding.frameSoftClose'))
    return blocker(
      unit,
      'buildError',
      errors,
      'Brakuje potwierdzonego wariantu domykacza dla archiwalnej RAMA/GAMA. Wyłącz domykacz lub wybierz potwierdzony system.',
    );
  if (errors.length)
    return blocker(unit, 'buildError', errors, 'Przed montażem rozwiąż błędy projektu przypisane do tego mebla.');
  const rearDoors = hasRearSlidingFront(unit);
  const mounting = rearDoors ? unit.construction.twoSidedMounting?.trim() : undefined;
  if (rearDoors && !mounting)
    return blocker(
      unit,
      'unsupported',
      ['sliding.twoSidedMounting'],
      'Ustal z wykonawcą, jak usztywnić i zamocować szafę bez pleców. Zapisz opis w kroku Drzwi przesuwne → Tył → Usztywnienie i mocowanie szafy.',
    );
  const ceilingKnown = ceiling !== undefined;
  const site = uprightSite(unit, ceiling);
  if (site) return site;
  const modules = result.modules.filter((m) => m.unitId === unit.id);
  const modular = modules.length > 1;
  const clearance = modular && moduleClearance(unit, modules, ceiling);
  if (clearance) return clearance;
  // W P5 korpus obraca się wokół osi wysokości, dopiero w P6 wokół osi szerokości (reguła standUp).
  const turnClearance = Math.hypot(unit.dims.w, unit.dims.d);
  if (
    !upright &&
    !modular &&
    unit.construction.connector?.systemId !== 'minifix-15-m200' &&
    ceiling !== undefined &&
    turnClearance > ceiling
  ) {
    return blocker(
      unit,
      'standUp',
      ['assembly.turnClearance'],
      `Obrót korpusu z lewego boku na front wymaga co najmniej ${Math.ceil(turnClearance)} mm. Wysokość pomieszczenia wynosi ${ceiling} mm. Zmień wymiary lub dobierz inną metodę montażu.`,
    );
  }
  const unsupported = (message: string) => blocker(unit, 'unsupported', [], message);
  const niche = unit.type === 'builtIn' ? unit.niche : undefined;
  if (niche && unit.fronts.length && (!niche.floorFixing || (niche.topTrack === 'ceiling' && !niche.ceilingFixing)))
    return unsupported(
      'Ustal rodzaj mocowania toru do posadzki i ewentualnie stropu. Wpisz w pomiarach zatwierdzone mocowania do rzeczywistych podłoży. Sprawdź przebieg instalacji.',
    );
  if (unit.fronts.some((front) => front.kind === 'sliding' && front.mount !== (niche ? 'niche' : 'inCarcass'))) {
    return unsupported(
      'Instrukcja obejmuje korpus szafy, półki, drążki, szuflady i drzwi przesuwne w korpusie. Wybrane wyposażenie wymaga odrębnego planu.',
    );
  }
  const prefix = `${unit.id}/`;
  const panels = result.panels.filter((panel) => panel.key.startsWith(prefix));
  const linear = result.linear.filter((part) => part.key.startsWith(prefix));
  const hardware = result.hardware.filter(({ assembly }) => assembly.parts[0]?.startsWith(prefix));
  if (upright && ceiling !== undefined) {
    const anchor = hardware.find(
      (f) => f.assembly.action === 'anchor' && ceiling - f.position.y < (unit.construction.assembly?.anchorSpace ?? 0),
    );
    if (anchor)
      return uprightBlock(
        unit.id,
        'anchorAccess',
        `Nad mocowaniem ${labels[anchor.assembly.parts[0] ?? '']} przy ścianie pozostaje ${ceiling - anchor.position.y} mm. Podana obwiednia kątownika i narzędzia to ${unit.construction.assembly?.anchorSpace} mm. Dobierz dostępne mocowanie lub zmień wysokość.`,
      );
  }
  const plan = new UnitSteps(unit.id, catalog, panels, linear, hardware, labels);
  const interiors = result.interiors.filter((layout) => layout.unitId === unit.id);
  const drawers = interiors.flatMap((layout) => layout.drawers);
  const metalSides = drawers.flatMap((d) => (d.metal ? [d.left, d.right] : []));
  const layouts = result.sliding.filter((layout) => layout.partPrefix.startsWith(prefix));
  if (niche && layouts.some((l) => l.tracks.some((t) => !t.screws.length)))
    return unsupported(
      'Potwierdź sposób i rozmieszczenie mocowań zakupionych torów we wnęce. W wybranym systemie brakuje zweryfikowanego planu zamocowania do podłoża.',
    );
  const glazing = layouts.flatMap((layout) =>
    layout.leaves.flatMap((leaf) => leaf.fillings.filter((f) => f.kind !== 'board')),
  );
  const codes = modular
    ? new Map(modules.map((m) => [m.tierId, moduleCode(unit, m.bodyIndex, m.tierIndex)]))
    : undefined;
  const fronts = collectFronts(plan, layouts, linear, codes);
  const hinged = result.interiors.filter((i) => i.unitId === unit.id).flatMap((i) => i.hinged ?? []);
  if (!fronts || fronts.length + new Set(hinged.map((leaf) => leaf.frontId)).size !== unit.fronts.length)
    return unsupported('Brakuje pełnych danych montażowych frontu.');
  if (
    plan.facts('rail').some(({ itemId, assembly }) => {
      const item = catalog.item(itemId);
      return item?.kind === 'railSupport' && item.position === 'end' && !plan.panels.has(assembly.parts[1] ?? '');
    })
  )
    return unsupported('Do końcowego gniazda drążka potrzebna jest fizyczna płyta nośna.');
  const accessories = interiors.flatMap((layout) => layout.accessories ?? []);
  const legs = interiors.flatMap((layout) => layout.legs ?? []);
  const warnings: AssemblyStep['warnings'][number][] = [];
  if (!ceilingKnown) warnings.push('ceiling');
  if (!rearDoors && unit.construction.wallFixing === false) warnings.push('wallFixing');
  plan.add('P0', {
    key: 'inventory',
    action: 'inventory',
    title: `Sprawdź części i miejsce montażu ${unit.code}`,
    instruction: [
      upright
        ? 'Porównaj części i okucia z listą. Przygotuj stanowisko do montażu w pionie, niezależne stężenia i sprzęt do kontrolowanego przemieszczania. Sprawdź najniższy sufit na całej drodze i dostęp do mocowań przed dosunięciem.'
        : 'Porównaj etykiety, formatki, odcinki i ilości okuć z listami projektu. Przygotuj zabezpieczone podłoże, stabilne podpory i miejsce na obrót korpusu.',
      modular &&
        (rearDoors
          ? 'Przed złożeniem wyznacz miejsca podparcia, złączy i uzgodnionych mocowań. Sprawdź dostęp narzędzi po zestawieniu brył.'
          : 'Przed złożeniem wyznacz miejsca podparcia, złączy i kotew ściennych. Sprawdź dojazd podnośnika, przestrzeń dla osprzętu i dostęp narzędzi do mocowań po osadzeniu nadstawek. Jeśli dostęp lub stabilizacja są niewystarczające, ustal inną metodę przed montażem.'),
      !ceilingKnown &&
        'Zmierz wysokość pomieszczenia i wpisz ją w projekcie, aby sprawdzić prześwit przed rozpoczęciem montażu.',
      rearDoors && 'Usztywnij i podeprzyj ramę bez pleców przed obrotem, przesuwaniem lub osadzaniem kolejnych brył.',
      !rearDoors &&
        unit.construction.wallFixing === false &&
        'W projekcie wyłączono mocowanie do ściany. Przed użytkowaniem uzgodnij sposób zabezpieczenia mebla przed przewróceniem.',
    ]
      .filter(Boolean)
      .join(' '),
    context: [...panels, ...linear, ...glazing, ...accessories, ...legs].map((part) => part.key).concat(metalSides),
    tools: ['tape'],
    warnings,
  });
  if (modular) {
    const assembled = planModules(plan, unit, result, modules, ceiling);
    if (typeof assembled !== 'boolean') return assembled;
    if (!assembled)
      return unsupported('Brakuje dostępnego połączenia lub podparcia potrzebnego do zestawienia korpusów.');
    planLeaves(plan, fronts);
    prepareHingedLeaves(plan, hinged);
    assembleDrawers(plan, drawers);
  } else {
    planDrilling(plan);
    planLeaves(plan, fronts);
    prepareHingedLeaves(plan, hinged);
    assembleDrawers(plan, drawers);
    planPremount(plan);
    const assembled = planCarcass(plan, unit, ceiling, upright ? modules[0] : undefined);
    if (typeof assembled !== 'boolean') return assembled;
    if (!assembled)
      return unsupported('Brakuje potwierdzonych połączeń potrzebnych do bezpiecznego złożenia tego układu.');
  }
  if (mounting)
    plan.add('P7', {
      key: 'stabilizeTwoSided',
      action: 'fix',
      title: 'Usztywnij i zamocuj szafę dwustronną',
      instruction: `Wykonaj mocowanie zgodnie z uzgodnionym opisem. ${mounting} Sprawdź podłoże i przebieg instalacji. Potwierdź stateczność i sztywność całego korpusu przed montażem torów i zawieszeniem skrzydeł.`,
      context: panels
        .filter(({ role }) => ['sideLeft', 'sideRight', 'top', 'bottom'].includes(role))
        .map(({ key }) => key),
      warnings: ['twoPersons', 'verifyHardware'],
    });
  if (niche && !planNicheTrim(plan)) return unsupported('Brakuje podparcia lub mocowania elementów maskujących wnęki.');
  const rails = interiors.flatMap((layout) => layout.rails);
  if (!planInterior(plan, rails, rearDoors)) {
    return unsupported('Brakuje potwierdzonych połączeń potrzebnych do bezpiecznego złożenia tego układu.');
  }
  installDrawers(plan, drawers);
  installAccessories(plan, accessories);
  hangHinged(plan, hinged);
  planFrontInstallation(plan, fronts, niche);
  const caps = plan.facts('finish');
  if (caps.length) {
    plan.add('P11', {
      key: 'caps',
      action: 'finish',
      title: 'Załóż zaślepki konfirmatów',
      instruction: 'Po sprawdzeniu połączeń załóż zaślepki na pokazane łby konfirmatów.',
      context: caps.flatMap(({ assembly }) => assembly.parts),
      facts: caps,
      view: 'detail',
    });
  }
  if (
    plan.remaining.size ||
    plan.fitted.size !==
      panels.length + linear.length + glazing.length + metalSides.length + accessories.length + legs.length
  ) {
    return unsupported('Nie wszystkie fizyczne elementy mają przypisaną obsługiwaną czynność montażową.');
  }
  return plan.steps;
}

/** Czysty plan, oddzielny dla każdego mebla. Blokada jednej szafy nie usuwa kroków pozostałych szaf. */
export function buildAssemblyPlan(
  project: Project,
  catalog: Catalog,
  result: BuildGeometry,
  labels: Readonly<Record<string, string>>,
): AssemblyPlan {
  const steps: AssemblyStep[] = [];
  const blockers: AssemblyBlocker[] = [];
  for (const unit of project.units) {
    const ceiling =
      unit.type === 'builtIn' && unit.niche
        ? Math.min(...unit.niche.h, project.room?.ceilingH ?? Infinity)
        : project.room?.ceilingH;
    const plan = planUnit(unit, ceiling, catalog, result, labels);
    if (Array.isArray(plan)) steps.push(...plan);
    else blockers.push(plan);
  }
  return { steps, blockers };
}
