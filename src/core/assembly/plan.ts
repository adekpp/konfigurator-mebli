import type { Catalog } from '@/core/catalog/types';
import type { BuildGeometry, Diagnostic } from '@/core/engine/types';
import type { FurnitureUnit, Project } from '@/core/model/schema';
import { iterateUnitNodes } from '@/core/model/traverse';
import { moduleCode } from '@/core/outputs/labels';
import { installAccessories } from './accessories';
import { planCarcass, planInterior } from './carcass';
import { assembleDrawers, installDrawers } from './drawers';
import { collectFronts, planFrontInstallation, planLeaves } from './fronts';
import { moduleClearance, planModules } from './modules';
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
  if (unit.fronts.some((front) => front.kind === 'sliding' && front.mount !== 'inCarcass')) {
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
  const warnings: AssemblyStep['warnings'][number][] = [];
  if (!ceilingKnown) warnings.push('ceiling');
  if (unit.construction.wallFixing === false) warnings.push('wallFixing');
  plan.add('P0', {
    key: 'inventory',
    action: 'inventory',
    title: `Sprawdź części i miejsce montażu ${unit.code}`,
    instruction: [
      upright
        ? 'Porównaj części i okucia z listą. Przygotuj stanowisko do montażu w pionie, niezależne stężenia i sprzęt do kontrolowanego przemieszczania. Sprawdź najniższy sufit na całej drodze i dostęp do mocowań przed dosunięciem.'
        : 'Porównaj etykiety, formatki, odcinki i ilości okuć z listami projektu. Przygotuj zabezpieczone podłoże, stabilne podpory i miejsce na obrót korpusu.',
      modular &&
        'Przed złożeniem wyznacz miejsca podparcia, złączy i kotew ściennych. Sprawdź dojazd podnośnika, przestrzeń dla osprzętu i dostęp narzędzi do mocowań po osadzeniu nadstawek. Jeśli dostęp lub stabilizacja są niewystarczające, ustal inną metodę przed montażem.',
      !ceilingKnown &&
        'Zmierz wysokość pomieszczenia i wpisz ją w projekcie, aby sprawdzić prześwit przed rozpoczęciem montażu.',
      unit.construction.wallFixing === false &&
        'W projekcie wyłączono mocowanie do ściany. Przed użytkowaniem uzgodnij sposób zabezpieczenia mebla przed przewróceniem.',
    ]
      .filter(Boolean)
      .join(' '),
    context: [...panels, ...linear, ...glazing, ...accessories].map((part) => part.key).concat(metalSides),
    tools: ['tape'],
    warnings,
  });
  if (modular) {
    const assembled = planModules(plan, unit, result, modules, ceiling);
    if (typeof assembled !== 'boolean') return assembled;
    if (!assembled)
      return unsupported('Brakuje dostępnego połączenia lub podparcia potrzebnego do zestawienia korpusów.');
    planLeaves(plan, fronts);
    assembleDrawers(plan, drawers);
  } else {
    planDrilling(plan);
    planLeaves(plan, fronts);
    assembleDrawers(plan, drawers);
    planPremount(plan);
    const assembled = planCarcass(plan, unit, ceiling, upright ? modules[0] : undefined);
    if (typeof assembled !== 'boolean') return assembled;
    if (!assembled)
      return unsupported('Brakuje potwierdzonych połączeń potrzebnych do bezpiecznego złożenia tego układu.');
  }
  const rails = interiors.flatMap(({ rails }) => rails.map((rail) => rail.key));
  if (!planInterior(plan, rails)) {
    return unsupported('Brakuje potwierdzonych połączeń potrzebnych do bezpiecznego złożenia tego układu.');
  }
  installDrawers(plan, drawers);
  installAccessories(plan, accessories);
  for (const leaf of hinged) {
    const assigned = (f: BuildGeometry['hardware'][number]) => f.assembly.parts[0] === leaf.key;
    const hinge = catalog.item(leaf.hingeItemId);
    plan.add('P9', {
      key: 'prepareHinged',
      token: leaf.key,
      action: 'premount',
      title: `Zamontuj okucia frontu ${labels[leaf.key]}`,
      instruction: `Ułóż front licem A do siebie. Sprawdź puszki Ø35 i krawędź D1 z karty. Osadź zawiasy ${hinge?.manufacturerCode ?? ''}, wyprostuj ramiona i przykręć mocowania. ${leaf.pullId ? 'Przykręć uchwyt przez otwory od lica wewnętrznego. ' : ''}Przykręć prowadniki do ${labels[leaf.support]} według odpowiadających im par otworów.`,
      facts: [
        ...plan.facts('hinge', assigned),
        ...plan.facts('frontPull', assigned),
        ...plan.facts('hingePlate', assigned),
      ],
      context: [leaf.key, leaf.support],
      tools: ['driver', 'tape'],
    });
    plan.add('P9', {
      key: 'hangHinged',
      token: leaf.key,
      action: 'hang',
      title: `Zawieś front ${labels[leaf.key]}`,
      instruction: `Podeprzyj skrzydło, wprowadź ramiona we właściwe prowadniki i sprawdź każde zatrzaśnięcie. Wyreguluj wysokość, nałożenie i głębokość.${leaf.adjustment ? ` Korekta nałożenia względem ustawienia fabrycznego: ${leaf.adjustment.toLocaleString('pl-PL')} mm.` : ''} Sprawdź szczeliny, otwarcie ${leaf.angle}° i pełny wysuw wyposażenia.`,
      add: [leaf.key],
      context: [leaf.support],
      tools: ['level', 'driver'],
    });
  }
  planFrontInstallation(plan, fronts);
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
    plan.fitted.size !== panels.length + linear.length + glazing.length + metalSides.length + accessories.length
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
    const plan = planUnit(unit, project.room?.ceilingH, catalog, result, labels);
    if (Array.isArray(plan)) steps.push(...plan);
    else blockers.push(plan);
  }
  return { steps, blockers };
}
