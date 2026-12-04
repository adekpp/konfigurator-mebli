import type { InteriorAccessory } from '@/core/engine/types';
import type { UnitSteps } from './steps';

function formatMm(value: number) {
  return `${value.toLocaleString('pl-PL', { maximumFractionDigits: 2 })} mm`;
}

export function installAccessories(plan: UnitSteps, accessories: readonly InteriorAccessory[]) {
  for (const a of accessories) {
    const kit = plan.catalog.item(a.itemId);
    if (kit?.kind !== 'accessoryKit') continue;
    const { spec } = kit;
    const [left, right] = a.hosts.map((key) => plan.labels[key] ?? key);
    const opening = `${formatMm(a.bounds.max.x - a.bounds.min.x)}`;
    const detail =
      spec.type === 'lift'
        ? `Odmierz ${formatMm(a.offset)} od spodu stropu komory do górnej krawędzi mechanizmu. Wyznacz oś w połowie głębokości korpusu. Przyłóż dostarczony szablon do obu boków w tej samej orientacji. Zamocuj mechanizmy L/P, odbojniki, drążek teleskopowy i pochwyt według s. 2–3 instrukcji GTV. Sprawdź zagłębienie wkrętów w płycie. Opuść i podnieś pustą windę, sprawdź pracę odbojnika. Maksymalny udźwig ${spec.loadKg} kg.`
        : `Ustaw spód zestawu ${formatMm(a.offset)} nad dnem komory. Wypoziomuj obie prowadnice na jej bokach. Pierwsze mocowanie jest ${formatMm(spec.firstFixing)} od czoła strefy użytkowej, następne ${formatMm(spec.fixingPitch)} dalej. Przenieś pozostałe punkty z rzeczywistych prowadnic według s. 2 instrukcji. Sprawdź długość wkrętów z zestawu względem płyty. Nałóż osłony, dopasuj ramę do światła i zatrzaśnij ją na obu prowadnicach. ${spec.type === 'trouserRack' ? `Załóż drążki w liczbie ${spec.rodCount}. ` : 'Zamocuj drucianą półkę na zatrzaskach ramy. '}Sprawdź pełny wysuw i cichy domyk.`;
    plan.add('P8', {
      key: 'accessory',
      action: 'attach',
      token: a.key,
      title: `Zamontuj ${plan.labels[a.key] ?? ''} · ${kit.name}`,
      instruction: `Komplet ${kit.manufacturerCode}, światło ${opening}. Płyty nośne: ${left} i ${right}. ${detail} Zapewnij przed meblem co najmniej ${formatMm(a.frontClearance)} miejsca na ruch pustego okucia. Sprawdź odstęp od drzwi i miejsce na zawartość.`,
      add: [a.key],
      context: a.hosts,
      facts: plan.facts('accessory', (f) => f.assembly.parts.includes(a.key)),
      tools: ['tape', 'level', 'driver'],
      view: 'detail',
    });
  }
}
