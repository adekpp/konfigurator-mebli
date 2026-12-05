import type { SlidingDoorSystemData } from '@/core/catalog/types';
import type { LinearPart, SlidingFillingPart, SlidingFrameProfile, SlidingFrontLayout } from '@/core/engine/types';
import type { UnitSteps } from './steps';

export interface FramedLeaf {
  fillings: readonly SlidingFillingPart[];
  firstHandle: string;
  lastHandle: string;
  lower: string;
  upper: string;
  dividers: string[];
}

export function collectFrame(
  leaf: SlidingFrontLayout['leaves'][number],
  cut: readonly LinearPart[],
  rear: boolean,
): FramedLeaf | undefined {
  const profiles = leaf.profiles ?? [];
  const group = (role: SlidingFrameProfile['role']) => profiles.filter((p) => p.role === role);
  const handles = group('handle').sort((a, b) =>
    rear ? b.bounds.min.x - a.bounds.min.x : a.bounds.min.x - b.bounds.min.x,
  );
  const [first, last] = handles,
    lower = group('bottomRail'),
    upper = group('topRail');
  const dividers = group('divider')
    .sort((a, b) => a.bounds.min.y - b.bounds.min.y)
    .map((p) => p.key);
  if (
    !first ||
    !last ||
    handles.length !== 2 ||
    lower.length !== 1 ||
    upper.length !== 1 ||
    !lower[0] ||
    !upper[0] ||
    !leaf.fillings.length ||
    dividers.length + 1 !== leaf.fillings.length ||
    cut.length !== profiles.length ||
    profiles.some((p) => !cut.some((c) => c.key === p.key))
  )
    return;
  return {
    fillings: leaf.fillings,
    firstHandle: first.key,
    lastHandle: last.key,
    lower: lower[0].key,
    upper: upper[0].key,
    dividers,
  };
}

/** Laguna RAMA / tor GAMA, instrukcja 241705, rys. 1–6. Profile i tafle są rzeczywistymi pozycjami projektu. */
export function planFramedLeaf(
  plan: UnitSteps,
  frame: FramedLeaf,
  number: number,
  system: SlidingDoorSystemData,
  code: string,
  rear: boolean,
) {
  const first = frame.fillings[0];
  if (!first) return;
  const label = (title: string) => `${code}Skrzydło ${number} · ${title}`;
  const view = rear ? 'rear' : 'top';
  const installed = [frame.firstHandle, frame.lower];
  const kit = plan.facts('leaf', (fact) => fact.itemId === system.kitItemId && fact.assembly.parts.includes(first.key));
  plan.add('P2', {
    key: 'frameStart',
    token: first.key,
    action: 'assemble',
    title: label('Przygotuj rączki i dolny ramiak'),
    instruction:
      'Potwierdź kompletację archiwalnej RAMA z dostawcą. Rozłóż profile na zabezpieczonym stole. W obu rączkach wywierć otwory według rys. 1, s. 2: Ø5 mm przez obie ścianki i Ø8 mm wyłącznie w ściance dostępowej. Wsuń dwa wózki dolne G do ramiaka. Przykręć pierwszą rączkę końcówką PH2. Drugą pozostaw do zamknięcia ramy.',
    add: installed,
    context: [frame.lastHandle],
    facts: kit,
    tools: ['tape', 'metalBits', 'driver'],
    warnings: ['verifyHardware'],
    view,
  });
  for (const [i, f] of frame.fillings.entries()) {
    const pane = f.kind !== 'board' && plan.catalog.glass(f.materialId);
    const mounting = pane
      ? `Sprawdź gotową taflę i krawędzie na zamówieniu dla szklarza. ${pane.safety} Załóż uszczelkę do szkła 4 mm według przekroju 2.3. Chroń krawędzie i przenoś taflę przy użyciu wyposażenia dobranego do jej masy i rodzaju.`
      : plan.catalog.board(f.materialId)?.tNom === 16
        ? 'Zastosuj klin do płyty 16 mm według przekroju 2.2.'
        : 'Osadź płytę 18 mm bez klina według przekroju 2.1.';
    plan.add('P2', {
      key: 'frameFilling',
      token: f.key,
      action: 'assemble',
      title: label(`Osadź wypełnienie ${i + 1} od dołu`),
      instruction: `${mounting} ${rear ? 'Sprawdź, czy lico zewnętrzne będzie zwrócone na tył szafy.' : 'Sprawdź stronę frontową.'} Wprowadź wypełnienie do przygotowanych rowków według rys. 2–3 instrukcji RAMA/GAMA.`,
      add: [f.key],
      context: installed,
      facts: plan.facts('leaf', (fact) => fact.itemId !== system.kitItemId && fact.assembly.parts.includes(f.key)),
      warnings: pane ? ['twoPersons'] : ['orientation'],
      view,
    });
    installed.push(f.key);
    const divider = frame.dividers[i];
    if (divider) {
      plan.add('P2', {
        key: 'frameDivider',
        token: divider,
        action: 'assemble',
        title: label(`Załóż łącznik nad wypełnieniem ${i + 1}`),
        instruction:
          'Osadź poziomy profil łączący na górnej krawędzi dolnego wypełnienia według rys. 3. Zostaw górny rowek dostępny dla następnego segmentu.',
        add: [divider],
        context: installed,
        view,
      });
      installed.push(divider);
    }
  }
  plan.add('P2', {
    key: 'frameClose',
    token: frame.upper,
    action: 'assemble',
    title: label('Zamknij ramę'),
    instruction:
      'Załóż górny ramiak, następnie drugą rączkę. Zgraj naroża i skręć ramę według rys. 4. Załóż dostarczone elementy wykończeniowe według rys. 5. Sprawdź podparcie i osadzenie każdej tafli.',
    add: [frame.upper, frame.lastHandle],
    context: installed,
    tools: ['driver'],
    view,
  });
  installed.push(frame.upper, frame.lastHandle);
  plan.add('P2', {
    key: 'frameGuides',
    token: first.key,
    action: 'premount',
    title: label('Zamontuj prowadniki górne'),
    instruction: `Zamontuj dwa górne prowadniki z kompletu i przygotuj regulację wózków według rys. 6. Sprawdź wymiar min. 65 mm przy końcach skrzydła według rys. 8. Zważ gotowe skrzydło z okuciami i profilami. Do montażu dopuszczaj skrzydło do ${system.maxLeafKg} kg. Odstaw je na zabezpieczone podparcie.`,
    context: installed,
    tools: ['driver', 'hex4'],
    warnings: ['verifyHardware', 'twoPersons'],
    view,
  });
}
