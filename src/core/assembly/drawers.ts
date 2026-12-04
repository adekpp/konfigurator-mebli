import type { InteriorDrawer } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { UnitSteps } from './steps';

export function assembleDrawers(plan: UnitSteps, drawers: readonly InteriorDrawer[]) {
  for (const d of drawers) {
    const walls = [d.left, d.right, d.front, d.back];
    plan.add('P2', {
      key: 'drawerBox',
      token: d.id,
      action: 'assemble',
      title: `Skręć skrzynkę ${plan.labels[d.front]}`,
      instruction:
        'Na płaskim stole ustaw czoło i tył między bokami. Skieruj oklejone krawędzie do góry. Skręć cztery naroża według kart wierceń. Łby konfirmatów zlicuj z powierzchnią boków i sprawdź przekątne.',
      add: walls,
      facts: plan.facts('drawerBox', (f) => walls.includes(f.assembly.parts[0] ?? '')),
      tools: ['driver', 'tape'],
    });
    plan.add('P2', {
      key: 'drawerBottom',
      token: d.id,
      action: 'nail',
      title: `Przybij dno ${plan.labels[d.bottom]}`,
      instruction:
        'Odwróć skrzynkę. Wycentruj HDF pod czterema ściankami, sprawdź ponownie przekątne i przybij dno w osiach krawędzi. Odstaw skrzynkę do montażu prowadnic.',
      add: [d.bottom],
      context: walls,
      facts: plan.facts('drawerBottom', (f) => f.assembly.parts[0] === d.bottom),
      tools: ['hammer', 'tape'],
      explode: '-y',
    });
  }
}

export function installDrawers(plan: UnitSteps, drawers: readonly InteriorDrawer[]) {
  for (const d of drawers) {
    const side = plan.panels.get(d.left);
    if (!side) continue;
    const sideBox = panelWorldBox(side.placement, side);
    const mm = (value: number) => value.toLocaleString('pl-PL', { maximumFractionDigits: 2 });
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
      context: [d.left, d.right, d.front, d.back, d.bottom, ...d.spacers],
      tools: ['level'],
    });
  }
}
