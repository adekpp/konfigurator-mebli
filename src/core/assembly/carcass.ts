import type { InteriorRail } from '@/core/engine/layout/rail';
import type { CarcassModule, HardwarePlacement, Panel } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3 } from '@/core/geometry/vec';
import type { FurnitureUnit } from '@/core/model/schema';
import { hasRearSlidingFront } from '@/core/model/traverse';
import { CONTACT_TOL } from '@/core/numeric/tolerance';
import { PANEL_NAMES } from '@/core/outputs/labels';
import { planCamFrame } from './cams';
import { insertBackBefore } from './groovedBack';
import type { UnitSteps } from './steps';
import type { AssemblyBlocker } from './types';
import { screwAccess, uprightBlock } from './upright';

function jointParts(facts: readonly HardwarePlacement[]): string[] {
  return facts.flatMap((fact) => fact.assembly.parts);
}

function joints(plan: UnitSteps, panel: Panel) {
  return plan.facts(
    'join',
    ({ assembly: { parts } }) =>
      parts.includes(panel.key) && parts.every((key) => key === panel.key || plan.fitted.has(key)),
  );
}

function attach(
  plan: UnitSteps,
  panel: Panel,
  phase: 'P4' | 'P6',
  upright = false,
  facts = joints(plan, panel),
): boolean {
  if (!facts.length) return false;
  const rightSide = panel.role === 'sideRight';
  const cappingTop = panel.role === 'top' && facts.some(({ assembly }) => assembly.parts[0] === panel.key);
  const name = `${PANEL_NAMES[panel.role].toLowerCase()} ${plan.labels[panel.key]}`;
  plan.add(phase, {
    key: 'attachPanel',
    token: panel.key,
    action: 'attach',
    title: rightSide ? `Zamknij korpus prawym bokiem ${plan.labels[panel.key]}` : `Połączenie konfirmatowe — ${name}`,
    instruction: upright
      ? 'Podtrzymuj element do skręcenia wszystkich oznaczonych styków. Płyty pionowe wprowadzaj pionowo, poziome na podporach na ich docelowej wysokości. Wkręcaj od strony pogłębienia na karcie. Utrzymuj stężenia i pozostaw wolną drogę do kolejnych łbów.'
      : rightSide
        ? 'Przyłóż prawy bok licem A do wnętrza. Zgraj otwory, podtrzymaj połączenia i wkręć konfirmaty.'
        : cappingTop
          ? 'Ustaw blat na górnej krawędzi lewego boku. Podeprzyj wolny koniec blatu i wkręć konfirmaty od strony pogłębienia na karcie.'
          : 'Ustaw element zgodnie z etykietą i otworami. Podeprzyj wolny koniec i skręć pokazane styki konfirmatami. Sprawdź stronę z pogłębieniem przed wkręceniem.',
    add: [panel.key],
    context: jointParts(facts),
    facts,
    tools: ['driver'],
    ...(upright && panel.role === 'plinthRear' && { view: 'rear' as const }),
    explode: cappingTop
      ? '+y'
      : upright
        ? rightSide
          ? '+x'
          : panel.role === 'plinthRear'
            ? '-z'
            : '+z'
        : phase === 'P6'
          ? '-y'
          : '+x',
  });
  return true;
}

/** Położenie wiąże półki z lewym końcem konkretnej kolumny również przy dowolnie zagnieżdżonych podziałach. */
export function planCarcass(
  plan: UnitSteps,
  unit: FurnitureUnit,
  ceiling: number | undefined,
  module?: CarcassModule,
): boolean | AssemblyBlocker {
  const upright = unit.construction.assembly?.mode === 'upright' ? unit.construction.assembly : undefined;
  const panels = [...plan.panels.values()];
  const left = panels.find((p) => p.role === 'sideLeft');
  const right = panels.find((p) => p.role === 'sideRight');
  if (!left || !right) return false;
  const structure = panels.filter(({ role }) => ['top', 'bottom', 'fixedShelf', 'partition'].includes(role));
  const cap = unit.construction.top === 'over' ? structure.find(({ role }) => role === 'top') : undefined;
  const frontSupport =
    cap && panelWorldBox(cap.placement, cap).max.z - panelWorldBox(left.placement, left).max.z > CONTACT_TOL
      ? ' Dopasuj wysokość stabilnych podkładów pod cofniętymi krawędziami ramy do wysunięcia blatu. Podeprzyj ramę w kilku punktach tak, aby spoczywała stabilnie frontem w dół.'
      : '';
  const located = structure.map((panel) => ({ panel, min: panelWorldBox(panel.placement, panel).min }));
  located.sort((a, b) => (Math.abs(a.min.x - b.min.x) > CONTACT_TOL ? a.min.x - b.min.x : a.min.y - b.min.y));
  if (upright && (!module || ceiling === undefined))
    return uprightBlock(unit.id, 'geometry', 'Brakuje wysokości stanowiska lub obwiedni korpusu.');
  const feet = plan.facts('leg');
  if (feet.length) {
    const bottom = feet[0]?.assembly.parts[0];
    const parts = [...new Set(feet.flatMap((f) => f.assembly.parts.slice(1)))];
    plan.add('P4', {
      key: 'furnitureLegs',
      action: 'attach',
      title: 'Zamocuj nóżki do dolnego wieńca',
      instruction:
        'Podeprzyj osobno wieniec spodem do góry. Dopasuj płyty nóżek do punktów na karcie wierceń. Sprawdź łby wkrętów w otworach płyt i dobierz pilot do materiału. Przykręć każdą stopę czterema wkrętami. Ustaw jednakową wysokość początkową. Przy montażu pionowym przygotuj podparcie wieńca na wysokości nóżek.',
      add: parts,
      context: bottom ? [bottom] : [],
      facts: feet,
      tools: ['driver', 'level', 'depthStop'],
      warnings: ['verifyHardware'],
    });
  }
  const plinths = panels.filter((p) => p.role === 'plinthFront' || p.role === 'plinthRear');
  const camFrame = unit.construction.connector?.systemId === 'minifix-15-m200';
  if (camFrame) {
    plan.pose = upright ? 'standing' : 'frontDown';
    const site = upright && module && ceiling !== undefined ? { module, ceiling, assembly: upright } : undefined;
    if (!planCamFrame(plan, site, frontSupport))
      return site
        ? uprightBlock(
            unit.id,
            'camAccess',
            'Brakuje drogi wsunięcia płyty lub miejsca na klucz przy gnieździe Minifix. Zmierz wolną przestrzeń na stanowisku z każdej strony, sprawdź wysokość podpór i długość klucza.',
          )
        : false;
  } else {
    if (upright) {
      plan.pose = 'standing';
      plan.add('P4', {
        key: 'standLeft',
        action: 'assemble',
        title: 'Ustaw i ustabilizuj lewy bok w pionie',
        instruction: `Ustaw lewy bok pionowo na nośnym stanowisku, ${upright.supportHeight ?? 0} mm nad posadzką. Przygotuj podparcie dolnego wieńca i niezależne stężenia zabezpieczające bok w obu kierunkach. Nie puszczaj płyty przed ustabilizowaniem. Zapewnij dostęp po obu bokach i od tyłu.`,
        add: [left.key],
        tools: ['handling', 'level'],
        warnings: ['twoPersons', 'orientation'],
      });
    } else {
      plan.pose = 'lyingOnLeft';
      plan.add('P4', {
        key: 'layLeft',
        action: 'lay',
        title: 'Połóż lewy bok licem A do góry',
        instruction:
          'Oprzyj lewy bok na stabilnych, wyściełanych podporach. Sprawdź, czy korpus zmieści się nad podporami. Pozostaw od spodu dostęp do otworów na konfirmaty. Skieruj krawędź D1 do przodu szafy i podeprzyj montowane części.',
        add: [left.key],
        warnings: ['orientation'],
      });
    }
    const occupied = new Map<string, Box3>([[left.key, panelWorldBox(left.placement, left)]]);
    const station =
      upright && module ? { rightEdge: module.bounds.max.x, rightSpace: upright.rightSpace ?? 0 } : undefined;
    for (const panel of [...located.map((p) => p.panel), right, ...(upright ? plinths : [])]) {
      const back = insertBackBefore(plan, panel, station);
      if (back !== true) return back;
      const facts = joints(plan, panel);
      if (upright && module && ceiling !== undefined) {
        if (panel.grooves?.length)
          for (const p of panels)
            if (p.role === 'back' && plan.fitted.has(p.key)) occupied.set(p.key, panelWorldBox(p.placement, p));
        for (const fact of facts) {
          const blocked = screwAccess(plan, fact, module, ceiling, upright, occupied);
          if (blocked) return blocked;
        }
        occupied.set(panel.key, panelWorldBox(panel.placement, panel));
      }
      if (!attach(plan, panel, 'P4', !!upright, facts)) return false;
    }
  }
  const frame = [left.key, right.key, ...structure.map((p) => p.key)];
  if (!upright && !camFrame) {
    plan.pose = 'frontDown';
    plan.add('P5', {
      key: 'frontDown',
      action: 'flip',
      title: 'Obróć korpus frontem w dół',
      instruction:
        (module
          ? `Na posadzce obrót tego korpusu wymaga co najmniej ${Math.ceil(Math.hypot(module.bounds.max.x - module.bounds.min.x, module.bounds.max.z - module.bounds.min.z))} mm wysokości. Sprawdź również podkłady, osprzęt i całą drogę. Zabezpiecz ramę przed przekoszeniem. Dobierz sprzęt do masy ramy i wykonaj kontrolowany obrót na zabezpieczone przednie krawędzie.`
          : 'Z pomocą drugiej osoby bezpiecznie opuśćcie skręcony korpus z podpór na zabezpieczoną posadzkę. Przed obrotem sprawdźcie rzeczywisty prześwit z podkładami. W razie braku miejsca lub możliwości utrzymania ciężaru przerwijcie pracę. Obróćcie korpus na zabezpieczone przednie krawędzie.') +
        frontSupport,
      context: frame,
      ...(module && { tools: ['handling'] as const }),
      warnings: ['twoPersons'],
    });
  }
  plan.add('P5', {
    key: 'diagonals',
    action: 'square',
    title: 'Wyrównaj przekątne korpusu',
    instruction:
      'Zmierz obie przekątne z tyłu, między przeciwległymi narożnikami. Skoryguj korpus, aż pomiary będą równe, i zabezpiecz go przed przesunięciem.' +
      (right.grooves?.length
        ? ` Sprawdź, czy wszystkie krawędzie HDF pozostały w rowkach. Zapewnij tymczasowe usztywnienie ramy na czas ${upright ? 'przemieszczania w pionie' : 'obrotu i przenoszenia'}.`
        : ''),
    context: frame,
    tools: ['tape'],
    warnings: ['diagonals'],
    view: upright ? 'rear' : 'top',
  });
  for (const back of panels.filter((p) => p.role === 'back' && !plan.fitted.has(p.key))) {
    const facts = plan.facts('back', (fact) => fact.assembly.parts.includes(back.key));
    if (!facts.length) return false;
    const partition = facts.some(({ assembly }) =>
      assembly.parts.some((key) => plan.panels.get(key)?.role === 'partition'),
    );
    plan.add('P5', {
      key: 'nailBack',
      token: back.key,
      action: 'nail',
      title: `Przybij plecy ${plan.labels[back.key]}`,
      instruction: `Oznacz na plecach przebieg krawędzi podparcia. Zachowaj równe przekątne i przybij płytę do wskazanych krawędzi boków i wieńców${partition ? ' oraz do krawędzi wskazanych przegród' : ''}, według rozmieszczenia gwoździ.`,
      add: [back.key],
      context: jointParts(facts),
      facts,
      tools: ['pencil', 'hammer'],
      warnings: ['diagonals'],
      view: upright ? 'rear' : 'top',
      explode: '-z',
    });
  }
  if (upright) {
    const caps = plan.facts('finish');
    if (caps.length)
      plan.add('P5', {
        key: 'uprightCaps',
        action: 'finish',
        title: 'Osłoń dostępne łby przed dosunięciem',
        instruction: 'Po sprawdzeniu połączeń załóż zaślepki z listy przed ograniczeniem dostępu do lic.',
        context: jointParts(caps),
        facts: caps,
      });
    plan.add('P6', {
      key: 'moveUpright',
      action: 'level',
      title: 'Przemieść usztywniony korpus pionowo',
      instruction:
        'Po sprawdzeniu przekątnych i zamocowaniu pleców lub stężeń utrzymaj korpus pionowo. Dobierz sprzęt do rzeczywistej masy i podparcia. Usuń osoby ze strefy za korpusem. Przemieść go pod kontrolą do miejsca ustawienia lub podnoszenia, wypoziomuj i utrzymaj stabilizację aż do zabezpieczenia.',
      context: frame,
      tools: ['handling', 'level'],
      warnings: ['twoPersons'],
    });
    return plan.workpiece ? true : planAnchors(plan, unit);
  }
  for (const plinth of plinths) {
    if (!plan.fitted.has(plinth.key) && !attach(plan, plinth, 'P6')) return false;
  }
  plan.pose = 'standing';
  if (module) {
    const mass = panels
      .filter((p) => plan.fitted.has(p.key) && p.role !== 'slidingFilling')
      .map((p) => {
        const density = plan.catalog.board(p.boardId)?.kgM2;
        return density === undefined ? undefined : (density * p.l * p.w) / 1e6;
      });
    const estimate = mass.every((m): m is number => m !== undefined)
      ? `Szacowana masa płyt w tym korpusie to ${Math.ceil(mass.reduce((sum, m) => sum + m, 0))} kg, do której dochodzą okucia.`
      : 'Katalog nie podaje masy wszystkich płyt tego korpusu.';
    plan.add('P6', {
      key: 'raise',
      action: 'raise',
      title: 'Postaw osobny korpus na posadzce',
      instruction: `${estimate} Ustal rzeczywistą masę i środek ciężkości. Dobierz sprzęt i osprzęt do obracania, masy oraz wymiarów korpusu. Sprawdź sztywność ramy, stabilność, prześwit i wolną drogę ruchu. Zabezpiecz korpus przed przewróceniem po postawieniu.`,
      context: frame,
      tools: ['handling'],
      warnings: ['twoPersons'],
    });
    return true;
  }
  plan.add('P6', {
    key: 'raise',
    action: 'raise',
    title: 'Postaw korpus w dwie osoby',
    instruction: feet.length
      ? 'Użyjcie stabilnych podpór i sprzętu odpowiedniego do masy korpusu. Unieście go ze znacznym prześwitem pod nóżkami, obróćcie pod kontrolą i opuśćcie pionowo na wszystkie stopy. Podczas obrotu chrońcie nóżki przed bocznym naciskiem.'
      : 'Sprawdź prześwit na całej drodze obrotu i usuń przeszkody. W dwie osoby podeprzyjcie korpus i postawcie go, obracając wokół dolnej przedniej krawędzi.',
    context: frame,
    warnings: ceiling !== undefined ? ['twoPersons'] : ['twoPersons', 'ceiling'],
  });
  plan.add('P6', {
    key: 'level',
    action: 'level',
    title: 'Wypoziomuj korpus',
    instruction:
      'Ustaw mebel w docelowym miejscu i sprawdź poziom wieńca w obu kierunkach oraz pion boków. Zapewnij równomierne, stabilne podparcie.',
    context: frame,
    tools: ['level'],
  });
  return planAnchors(plan, unit);
}

export function planAnchors(plan: UnitSteps, unit: FurnitureUnit): boolean {
  if (hasRearSlidingFront(unit)) return true;
  const anchors = plan.facts('anchor');
  if (unit.construction.wallFixing !== false) {
    if (!anchors.length) return false;
    plan.add('P7', {
      key: 'anchor',
      action: 'fix',
      title: 'Zabezpiecz szafę przed przewróceniem',
      instruction:
        'Sprawdź przebieg instalacji w ścianie. Zamocuj kątowniki do korpusu oraz do nośnego podłoża, dobierając kołki i wkręty do rodzaju ściany i instrukcji mocowania.',
      context: jointParts(anchors),
      facts: anchors,
      tools: ['wallDetector', 'drill', 'driver'],
      warnings: ['wallFixing', 'verifyHardware'],
      view: 'detail',
    });
  }
  return true;
}

export function planInterior(plan: UnitSteps, rails: readonly InteriorRail[], rearAccess: boolean): boolean {
  for (const shelf of plan.panels.values()) {
    if (shelf.role !== 'adjShelf') continue;
    const facts = plan.facts('shelf', ({ assembly }) => assembly.parts[0] === shelf.key);
    if (!facts.length) return false;
    plan.add('P8', {
      key: 'shelf',
      token: shelf.key,
      action: 'insert',
      title: `Osadź półkę ${plan.labels[shelf.key]}`,
      instruction:
        'Włóż podpórki w odpowiadające sobie otwory po obu stronach komory. Oprzyj półkę na wszystkich podpórkach, obrzeżem do przodu.',
      add: [shelf.key],
      context: jointParts(facts),
      facts,
      warnings: ['orientation'],
      explode: '+z',
    });
  }
  const mm = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1, useGrouping: false });
  const railOrder = rearAccess
    ? rails
    : Array.from(Map.groupBy(rails, ({ cellId }) => cellId).values()).flatMap((group) =>
        group.sort((a, b) => Number(a.row !== 'rear') - Number(b.row !== 'rear')),
      );
  for (const rail of railOrder) {
    const { key, row, level } = rail;
    const fromRear = row === 'rear' && rearAccess;
    const location = [
      fromRear ? 'od tyłu' : row === 'rear' ? 'w głębi' : row === 'front' ? 'od przodu' : '',
      level === 'lower' ? 'na dole' : level === 'upper' ? 'u góry' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const facts = plan.facts('rail', ({ assembly }) => assembly.parts[0] === key);
    const centres = facts.filter(({ itemId }) => {
      const item = plan.catalog.item(itemId);
      return item?.kind === 'railSupport' && item.position === 'centre';
    });
    const centre = centres[0];
    const mounts = centres.map((f) => `${mm.format(f.position.x - rail.from.x)} mm`).join(', ');
    const prep = centre
      ? `Na dociętym drążku zaznacz osie podpór w odległości ${mounts} od lewego końca, patrząc od frontu. Oś rury wypada ${mm.format(centre.position.y - rail.from.y)} mm pod płytą. Nasuń podpory na drążek przed osadzeniem końców. Zamocuj je pod wskazaną stałą płytą według instrukcji okucia i potwierdź dopuszczalne obciążenie zestawu. `
      : '';
    plan.add('P8', {
      key: 'rail',
      token: key,
      action: 'insert',
      title: `Osadź drążek ${plan.labels[key]}${location ? ` ${location}` : ''}`,
      instruction: `${prep}${row === 'rear' && !rearAccess ? 'Wsuń drążek od frontu do tylnego rzędu. ' : ''}Osadź końce drążka w przygotowanych gniazdach i sprawdź ich zablokowanie.`,
      add: [key],
      context: jointParts(facts),
      facts,
      tools: centre ? ['driver'] : [],
      ...(fromRear && { view: 'rear' }),
      explode: fromRear ? '-z' : '+z',
    });
  }
  return true;
}
