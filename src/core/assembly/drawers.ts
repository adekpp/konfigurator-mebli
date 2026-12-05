import type { InteriorDrawer } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { UnitSteps } from './steps';

const mm = (value: number) => value.toLocaleString('pl-PL', { maximumFractionDigits: 2 });

function attachFacade(plan: UnitSteps, d: InteriorDrawer, box: string[]) {
  if (!d.facade) return false;
  const { key } = d.facade;
  plan.add('P2', {
    key: 'drawerFacade',
    token: d.id,
    action: 'attach',
    title: `Zamocuj front nakładany ${plan.labels[key]}`,
    instruction:
      (d.metal
        ? 'Wywierć na tylnej stronie frontu gniazda INSERTA według karty z ogranicznikiem głębokości 12 mm. Zamontuj oba mocowania ZSF.39A2, zamknij dźwignie i wepnij front w stalowe boki.'
        : 'Ustaw nakładany front na podkładkach szczelinowych i przytrzymaj ściskami. Od środka skrzynki przeprowadź cztery wkręty przez otwory czoła. Sprawdź głębokość na odpadzie, aby zachować zewnętrzne lico.') +
      (d.facade.stabilizers.length
        ? ' Dopasuj stabilizacje Z96.10E1 do gniazd EXPANDO w dolnej części frontu. Przyłóż płytki od spodu dna i przykręć przez ich otwory, dobierając wkręty z zestawu mocowań do płyty 16 mm.'
        : '') +
      ' Przykręć uchwyt RAY od tyłu frontu, sprawdź osadzenie śrub M4. Po zamontowaniu szuflady sprawdź odstępy po wszystkich stronach i ruch uchwytu.',
    add: [key],
    context: box,
    facts: plan.facts('drawerFacade', (f) => f.assembly.parts[0] === key),
    tools: ['driver', 'drill', 'depthStop', 'tape'],
  });
  return true;
}
export function assembleDrawers(plan: UnitSteps, drawers: readonly InteriorDrawer[]) {
  for (const d of drawers) {
    if (d.metal) {
      const pre = [d.left, d.right, d.back, d.bottom];
      plan.add('P2', {
        key: 'metalDrawerBox',
        token: d.id,
        action: 'assemble',
        title: `Złóż TANDEMBOX ${d.metal.heightClass} · ${plan.labels[d.bottom]}`,
        instruction:
          'Sprawdź płytę 16 mm. Przykręć lewy i prawy uchwyt do zewnętrznego lica tyłu według karty punktowania. Zatrzaśnij tył w stalowych bokach. Wsuń dno od przodu, odwróć złożenie i przykręć dno przez fabryczne otwory boków. Dobierz wkręty do otworów i płyty.',
        add: pre,
        facts: plan.facts('drawerBox', (f) => pre.includes(f.assembly.parts[0] ?? '')),
        tools: ['tape', 'driver'],
        warnings: ['verifyHardware'],
      });
      if (attachFacade(plan, d, pre)) continue;
      plan.add('P2', {
        key: 'metalDrawerFront',
        token: d.id,
        action: 'attach',
        title: `Zamontuj front wewnętrzny ${plan.labels[d.front]}`,
        instruction: `Przytnij profil Z31L1036A do ${plan.linearLengths.get(d.front)} mm, usuń zadziory. Wstaw końcówki z kompletu i przykręć je dostarczonymi wkrętami. Wepnij front w boki i zamontuj uchwyt ZIF.80M5. Przy korpusie szerszym niż 600 mm zamocuj środek zgodnie z rysunkiem Blum 7b. Załóż zaślepki po regulacji.`,
        add: [d.front],
        context: pre,
        facts: plan.facts('drawerBottom', (f) => f.assembly.parts[0] === d.front),
        tools: ['tape', 'driver'],
      });
      continue;
    }
    const walls = [d.left, d.right, d.front, d.back];
    const undermount = d.undermount;
    plan.add('P2', {
      key: 'drawerBox',
      token: d.id,
      action: 'assemble',
      title: `Skręć skrzynkę ${plan.labels[d.front]}`,
      instruction: undermount
        ? 'Na płaskim stole ustaw czoło i podniesiony tył między bokami. Ustaw dolną krawędź tyłu równo ze spodem dna w jego docelowym położeniu. Skręć naroża według kart wierceń, zlicuj łby i sprawdź przekątne.'
        : 'Na płaskim stole ustaw czoło i tył między bokami. Skieruj oklejone krawędzie do góry. Skręć cztery naroża według kart wierceń. Łby konfirmatów zlicuj z powierzchnią boków i sprawdź przekątne.',
      add: walls,
      facts: plan.facts('drawerBox', (f) => walls.includes(f.assembly.parts[0] ?? '')),
      tools: ['driver', 'tape'],
    });
    plan.add('P2', {
      key: 'drawerBottom',
      token: d.id,
      action: undermount ? 'attach' : 'nail',
      title: `${undermount ? 'Zamocuj wpuszczone dno i zatrzaski' : 'Przybij dno'} ${plan.labels[d.bottom]}`,
      instruction: undermount
        ? `Odwróć skrzynkę. Wstaw dno między ścianki i ustaw jego spód ${mm(undermount.bottomRecess)} mm powyżej dolnych krawędzi boków. Przykręć dno przez boki według kart i zlicuj łby. ${undermount.catchInstruction} ${undermount.rearInstruction}`
        : 'Odwróć skrzynkę. Wycentruj HDF pod czterema ściankami, sprawdź ponownie przekątne i przybij dno w osiach krawędzi. Odstaw skrzynkę do montażu prowadnic.',
      add: [d.bottom],
      context: walls,
      facts: plan.facts('drawerBottom', (f) => f.assembly.parts[0] === d.bottom),
      tools: undermount ? ['tape', 'pencil', 'drill', 'depthStop', 'driver'] : ['hammer', 'tape'],
      ...(undermount && { warnings: ['verifyHardware'] as const }),
      explode: '-y',
    });
    attachFacade(plan, d, [...walls, d.bottom]);
  }
}

export function installDrawers(plan: UnitSteps, drawers: readonly InteriorDrawer[]) {
  for (const d of drawers) {
    if (d.metal) {
      const metal = d.metal;
      const positions = d.supports.flatMap((key) => {
        const panel = plan.panels.get(key);
        if (!panel) return [];
        const b = panelWorldBox(panel.placement, panel);
        return `${plan.labels[key]}: oś ${(d.runnerY - b.min.y).toLocaleString('pl-PL')} mm nad dołem, płaszczyzna odniesienia ${(b.max.z - metal.runnerFront).toLocaleString('pl-PL')} mm za frontem płyty.`;
      });
      plan.add('P8', {
        key: 'metalDrawerRunners',
        token: d.id,
        action: 'attach',
        title: `Przykręć prowadnice BLUMOTION 578M · ${d.nl} mm`,
        instruction: `${d.spacers.length ? 'Zamocuj oznaczone dystanse na całej długości do fizycznych boków komory. ' : ''}${positions.join(' ')} Od płaszczyzny odniesienia odmierz w głąb ${metal.screwOffsets.join(', ')} mm na obu prowadnicach. Sprawdź oznaczenia z nałożonymi prowadnicami. Karty podają płytkie punkty pod wkręty do płyty Ø4 × 15 mm. Dobierz pilot do materiału. Sprawdź poziom.`,
        add: d.spacers,
        context: d.supports,
        facts: plan.facts('drawerRunner', (f) => f.assembly.parts[0] === d.left),
        tools: ['level', 'tape', 'driver', 'depthStop'],
      });
      plan.add('P8', {
        key: 'metalDrawerInsert',
        token: d.id,
        action: 'insert',
        title: `Osadź i wyreguluj ${plan.labels[d.front]}`,
        instruction:
          'Osadź szufladę na obu prowadnicach Blum i sprawdź zatrzaśnięcie. Wyreguluj położenie frontu, zamknij zaślepki, sprawdź pełny wysuw i domykanie. Za odsuniętymi drzwiami sprawdź przejście wraz z uchwytem. Łączna masa ruchomej szuflady z zawartością nie może przekraczać 30 kg.',
        context: [d.left, d.right, d.front, d.bottom, d.back, ...d.spacers],
        tools: ['level', 'driver'],
      });
      continue;
    }
    if (d.undermount) {
      const { systemName, runnerFront, screwOffsets, maxLoadKg } = d.undermount;
      const positions = d.supports.flatMap((key) => {
        const panel = plan.panels.get(key);
        if (!panel) return [];
        const { min, max } = panelWorldBox(panel.placement, panel);
        return `Na ${plan.labels[key]} wyznacz oś mocowań ${mm(d.runnerY - min.y)} mm nad dołem płyty i bazę ${mm(max.z - runnerFront)} mm za przednią krawędzią.`;
      });
      plan.add('P8', {
        key: 'undermountDrawerRunners',
        token: d.id,
        action: 'attach',
        title: `Zamocuj prowadnice ukryte ${systemName} · ${d.nl} mm`,
        instruction: `${d.spacers.length ? 'Zamocuj dystanse do boków komory. ' : ''}${positions.join(' ')} Od bazy odmierz w głąb ${screwOffsets.map(mm).join(', ')} mm po obu stronach. Sprawdź punkty z rzeczywistymi prowadnicami, dobierz pilot do materiału i zamontuj prowadnice równolegle.`,
        add: d.spacers,
        context: [d.left, d.right, ...d.supports],
        facts: plan.facts('drawerRunner', (f) => f.assembly.parts[0] === d.left),
        tools: ['tape', 'level', 'pencil', 'drill', 'depthStop', 'driver'],
        warnings: ['verifyHardware'],
        view: 'detail',
      });
      plan.add('P8', {
        key: 'drawerInsert',
        token: d.id,
        action: 'insert',
        title: `Osadź i wyreguluj ${plan.labels[d.front]}`,
        instruction: `Wysuń obie prowadnice i osadź skrzynkę na nich równolegle. Wsuń ją aż do zablokowania obu zatrzasków i sprawdź połączenie z tyłu. Wyreguluj front. Sprawdź pełny wysuw i domykanie oraz przejście przy otwartych drzwiach, jeśli występują. Łączna masa ruchomej szuflady z zawartością nie może przekraczać ${mm(maxLoadKg)} kg, a skrzynka i podparcie muszą być dobrane do obciążenia.`,
        context: [d.left, d.right, d.front, d.back, d.bottom, ...d.spacers, ...(d.facade ? [d.facade.key] : [])],
        tools: ['level', 'driver'],
      });
      continue;
    }
    const side = plan.panels.get(d.left);
    if (!side) continue;
    const sideBox = panelWorldBox(side.placement, side);
    const axis = mm(d.runnerY - sideBox.min.y);
    const positions = d.supports.flatMap((key) => {
      const host = plan.panels.get(key);
      if (!host) return [];
      const bounds = panelWorldBox(host.placement, host);
      return `Na ${plan.labels[key]} oś ${mm(d.runnerY - bounds.min.y)} mm nad dołem płyty, początek ${mm(bounds.max.z - sideBox.max.z)} mm za przednią krawędzią.`;
    });
    plan.add('P8', {
      key: 'drawerRunners',
      token: d.id,
      action: 'attach',
      title: `Zamontuj prowadnice ${d.nl} mm do ${plan.labels[d.front]}`,
      instruction: `${d.spacers.length ? 'Przymocuj oznaczone dystanse do boków komory. ' : ''}Wypnij człony prowadnic. Na skrzynce ustaw oś ${axis} mm nad dołem drewnianego boku, początek równo z czołem. ${positions.join(' ')} Zaznacz otwory przez metal, omijając konfirmaty i mocowania po drugiej stronie podpór. Dobierz łby, długości wkrętów i piloty do płyty. Sprawdź równoległość i oba luzy boczne (12,5–12,9 mm).`,
      add: d.spacers,
      context: [d.left, d.right, ...d.supports],
      facts: plan.facts('drawerRunner', (f) => f.assembly.parts[0] === d.left),
      tools: ['tape', 'level', 'pencil', 'drill', 'depthStop', 'driver'],
      warnings: ['verifyHardware'],
      view: 'detail',
    });
    plan.add('P8', {
      key: 'drawerInsert',
      token: d.id,
      action: 'insert',
      title: `Wsuń szufladę ${plan.labels[d.front]}`,
      instruction:
        'Wprowadź oba prowadniki równolegle do zatrzaśnięcia. Sprawdź pełny wysuw i zamknięcie. Po zawieszeniu drzwi sprawdź przejście szuflady przy odsuniętych skrzydłach.',
      context: [d.left, d.right, d.front, d.back, d.bottom, ...d.spacers, ...(d.facade ? [d.facade.key] : [])],
      tools: ['level'],
    });
  }
}
