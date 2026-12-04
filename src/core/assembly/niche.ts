import type { Panel } from '@/core/engine/types';
import type { Niche } from '@/core/model/schema';
import type { UnitSteps } from './steps';

const procedures = {
  nicheReturn:
    'Dosuń listwę do zewnętrznego boku. Podeprzyj ją od frontu i przykręć od wnętrza korpusu przed montażem półek ruchomych.',
  nicheFiller:
    'Przenieś przebieg ściany i sufitu na półfabrykat. Przytnij od strony ściany, pozostawiając prostą oklejoną krawędź przy drzwiach. Przymierz, ustaw w pionie i zamocuj od frontu do listwy wsporczej.',
  nicheHeader:
    'Wprowadź płytę poziomo od frontu i oprzyj na wieńcach każdej bryły. Podeprzyj wysuniętą część. Wypoziomuj spód i przykręć płytę od wnętrza przez górne wieńce. Przed założeniem toru sprawdź zamocowanie i nośność nadwieszenia.',
  nicheFascia:
    'Wytrasuj linię sufitu i dotnij górną krawędź blendy. Ustaw blendę na płycie nośnej. Przykręć ją od spodu przed założeniem górnego toru i zlicuj łby.',
} as const;

export function planNicheTrim(plan: UnitSteps) {
  const panels = [...plan.panels.values()];
  for (const [role, instruction] of Object.entries(procedures)) {
    for (const p of panels.filter((p) => p.role === role)) {
      const facts = plan.facts('nicheTrim', (f) => f.assembly.parts[0] === p.key);
      const context = facts.flatMap((f) => f.assembly.parts.slice(1));
      if (!facts.length || context.some((key) => !plan.fitted.has(key))) return false;
      const extra =
        role === 'nicheFiller'
          ? ` Po dopasowaniu wytrasuj oś wkrętów ${p.t / 2} mm od prostej krawędzi przy świetle drzwi. Wysokości od gotowej posadzki: ${facts.map((f) => f.position.y).join(', ')} mm. W masce wykonaj przeloty Ø4,5 mm.`
          : ' Użyj przelotów Ø4,5 mm z karty. Zlicuj łeb i sprawdź na odpadzie nawiercenie w płycie przyjmującej wkręt.';
      const drilling =
        role === 'nicheHeader' ? p.machining.flatMap((h, i) => (h.purpose === 'nicheFixing' ? [i] : [])) : [];
      if (drilling.length)
        plan.add('P7', {
          key: 'drill',
          token: p.key,
          action: 'drill',
          title: `Nawierć płytę nośną ${plan.labels[p.key]}`,
          instruction:
            'Przed wsunięciem płyty nośnej wykonaj na stole przeloty Ø4,5 mm pod wkręty do blendy. Wierć od spodu według karty z podkładem pod płytą. Dopasuj pogłębienie do łba wkrętu, aby tor mógł przylegać płasko.',
          context: [p.key],
          tools: ['drill', 'drillGuide'],
          drilling: [{ partKey: p.key, holeIndices: drilling }],
          view: 'detail',
        });
      plan.add('P7', {
        key: 'nicheTrim',
        token: p.key,
        action: 'attach',
        title: `Zamontuj ${plan.labels[p.key]}`,
        instruction: instruction + extra,
        add: [p.key],
        context,
        facts,
        tools: ['level', 'pencil', 'driver'],
        warnings: ['verifyHardware'],
        explode: '+z',
      });
    }
  }
  return true;
}

export function nicheTrackInstruction(top: boolean, n: Niche, support: Panel | undefined) {
  const substrate = top
    ? support
      ? 'do spodu płyty nośnej'
      : `do nośnego sufitu (${n.ceilingFixing})`
    : `do posadzki (${n.floorFixing})`;
  return `Ustaw tor ${substrate} w jednej płaszczyźnie przed wszystkimi korpusami. Potwierdź rodzaj podłoża, brak instalacji na drodze wiercenia i sposób mocowania. Przenieś osie z profilu, sprawdź poziom, pion i równoległość obu torów. Przed zamocowaniem wsuń wymagane stopery i pozycjonery.`;
}
