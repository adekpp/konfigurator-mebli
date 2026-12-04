/**
 * Teksty interfejsu i formatowanie po polsku.
 *
 * Moduł czysty (bez DOM): używany przez UI, walidację i eksport. Komunikaty diagnostyk
 * dojdą tutaj w M1 (plan, „Walidacja”).
 */

/** Formy liczby mnogiej wg reguł CLDR dla języka polskiego. */
export interface PluralForms {
  /** 1 (np. „formatka”) */
  one: string;
  /** 2–4, 22–24, … (np. „formatki”) */
  few: string;
  /** 0, 5–21, 25–31, … (np. „formatek”) */
  many: string;
  /** ułamki (np. „formatki”) */
  other: string;
}

const pluralRules = new Intl.PluralRules('pl-PL');

/** Zwraca odpowiednią formę rzeczownika dla liczby `n`. */
export function plural(n: number, forms: PluralForms): string {
  const category = pluralRules.select(n);
  switch (category) {
    case 'one':
      return forms.one;
    case 'few':
      return forms.few;
    case 'many':
      return forms.many;
    default:
      return forms.other;
  }
}

/** „5 formatek”, „2 formatki” — liczba sformatowana po polsku + właściwa forma. */
export function countOf(n: number, forms: PluralForms): string {
  return `${formatNumber(n)} ${plural(n, forms)}`;
}

/** Liczba po polsku: przecinek dziesiętny, spacja niełamiąca jako separator tysięcy (od 10 000). */
export function formatNumber(value: number, maxDecimals = 1): string {
  return new Intl.NumberFormat('pl-PL', { maximumFractionDigits: maxDecimals }).format(value);
}

/** Długość w milimetrach do wyświetlenia, np. `1564 mm`, `0,5 mm`. */
export function formatMm(value: number, maxDecimals = 1): string {
  return `${formatNumber(value, maxDecimals)} mm`;
}

/** Teksty powłoki aplikacji. */
export const pl = {
  app: {
    title: 'Konfigurator mebli',
    untitledProject: 'Nowy projekt',
  },
  steps: {
    dimensions: 'Wymiary i korpus',
    interior: 'Wnętrze',
    slidingDoors: 'Drzwi przesuwne',
    materials: 'Materiały',
    hardware: 'Okucia',
    summary: 'Podsumowanie',
    export: 'Eksport',
  },
  actions: {
    undo: 'Cofnij',
    redo: 'Ponów',
    share: 'Udostępnij',
    export: 'Eksport',
  },
  viewModes: {
    view3d: '3D',
    front: 'Przód',
    interior: 'Wnętrze',
    doors: 'Drzwi',
    panel: 'Formatka',
  },
  shell: {
    stepsHeading: 'Kroki',
    inspectorHeading: 'Inspektor',
    inspectorEmpty: 'Zaznacz element, aby zobaczyć jego wymiary, materiał i obróbki.',
    viewportPlaceholder: 'Tu pojawi się model szafy. Silnik i widok 3D powstają w kamieniu milowym M1.',
    noWarnings: 'Brak ostrzeżeń',
    sheets: 'Arkusze',
    price: 'Cena',
    notAvailable: '—',
  },
  units: {
    panels: { one: 'formatka', few: 'formatki', many: 'formatek', other: 'formatki' },
    warnings: { one: 'ostrzeżenie', few: 'ostrzeżenia', many: 'ostrzeżeń', other: 'ostrzeżenia' },
  },
} as const;

export type StepKey = keyof typeof pl.steps;
export type ViewModeKey = keyof typeof pl.viewModes;
