import type { HingedLeaf } from '@/core/engine/types';
import type { UnitSteps } from './steps';

export function prepareHingedLeaves(plan: UnitSteps, leaves: readonly HingedLeaf[]) {
  for (const leaf of leaves) {
    const assigned = (f: { assembly: { parts: readonly string[] } }) => f.assembly.parts[0] === leaf.key;
    const hinge = plan.catalog.item(leaf.hingeItemId);
    plan.add('P2', {
      key: 'prepareHinged',
      token: leaf.key,
      action: 'premount',
      title: `Zamontuj okucia frontu ${plan.labels[leaf.key]}`,
      instruction: `Ułóż front na zabezpieczonym stole licem A do siebie. Sprawdź puszki Ø35 i krawędź D1 z karty. Osadź zawiasy ${hinge?.manufacturerCode ?? ''} i przykręć mocowania. ${leaf.pullId ? 'Przykręć uchwyt śrubami od strony wnętrza. ' : ''}Odłóż gotowe skrzydło na zabezpieczone miejsce.`,
      facts: [...plan.facts('hinge', assigned), ...plan.facts('frontPull', assigned)],
      context: [leaf.key],
      warnings: ['orientation', ...(leaf.bounds.max.y - leaf.bounds.min.y > 1500 ? ['twoPersons' as const] : [])],
      tools: ['driver', 'tape'],
      view: 'detail',
    });
  }
}

export function hangHinged(plan: UnitSteps, leaves: readonly HingedLeaf[]) {
  for (const leaf of leaves) {
    const correction = leaf.adjustment
      ? ` Korekta nałożenia względem ustawienia fabrycznego: ${leaf.adjustment.toLocaleString('pl-PL')} mm.`
      : '';
    plan.add('P9', {
      key: 'hangHinged',
      token: leaf.key,
      action: 'hang',
      title: `Zawieś front ${plan.labels[leaf.key]}`,
      instruction: `Przykręć prowadniki do ${plan.labels[leaf.support]} według odpowiadających im par otworów. Podeprzyj skrzydło, wprowadź ramiona we właściwe prowadniki i sprawdź każde zatrzaśnięcie. Wyreguluj wysokość, nałożenie i głębokość.${correction} Sprawdź szczeliny, otwarcie ${leaf.angle}° i pełny wysuw wyposażenia.`,
      facts: plan.facts('hingePlate', (f) => f.assembly.parts[0] === leaf.key),
      add: [leaf.key],
      context: [leaf.support],
      tools: ['level', 'driver'],
      explode: '+z',
    });
  }
}
