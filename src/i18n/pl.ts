/**
 * Teksty interfejsu i formatowanie po polsku.
 *
 * Moduł czysty (bez DOM): używany przez UI, walidację i eksport. Komunikaty diagnostyk
 * dojdą tutaj w M1 (plan, „Walidacja”).
 */
import type { EditRefusal, EditRefusalCode } from '@/core/edit/commands';
import type { DecodeError } from '@/core/model/file';
import { formatIssues } from '@/core/model/validate';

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
    viewportPlaceholder: 'Podgląd modelu szafy jest w przygotowaniu.',
    noWarnings: 'Brak ostrzeżeń',
    sheets: 'Arkusze',
    price: 'Cena',
    notAvailable: '—',
  },
  configuration: {
    mm: 'mm',
    opening: 'Otwieranie projektu…',
    dimensions: 'Wymiary zewnętrzne',
    dimension: { w: 'Szerokość', h: 'Wysokość', d: 'Głębokość' },
    ceiling: 'Wysokość sufitu (opcjonalna)',
    construction: 'Konstrukcja',
    back: 'Plecy',
    nailed: 'Przybite',
    groove: 'We wpuście',
    base: 'Podstawa',
    plinth: 'Cokół',
    legs: 'Nóżki',
    none: 'Brak',
    plinthHeight: 'Wysokość cokołu',
    plinthSetback: 'Cofnięcie cokołu',
    wallFixing: 'Mocowanie do ściany',
    preset: 'Wzorzec szafy',
    choosePreset: 'Wybierz wzorzec',
    choosePresetHint: 'Wybierz wzorzec w kroku „Wymiary i korpus”.',
    presets: { r1a: 'R1a · 2 skrzydła', r1b: 'R1b · 3 skrzydła' },
    addSliding: 'Dodaj drzwi przesuwne',
    noSlidingSystem: 'Brak dostępnego systemu drzwi przesuwnych.',
    slidingSystem: 'System drzwi',
    leafCount: 'Liczba skrzydeł',
    automatic: 'Automatycznie',
    softClose: 'Domykacze',
    numberRange: (min: number, max: number, whole: boolean) =>
      `Wpisz wartość od ${formatNumber(min)} do ${formatMm(max)}${whole ? ' w pełnych milimetrach.' : '.'}`,
    stepUnavailable: 'Ten krok będzie dostępny w kolejnej wersji.',
    stepStatus: {
      done: 'Ustawienia gotowe',
      warning: 'Sprawdź ostrzeżenia',
      error: 'Wymaga poprawy',
    },
    save: {
      idle: 'Autozapis włączony',
      pending: 'Zapisywanie…',
      saved: 'Zapisano na tym urządzeniu',
      unavailable: 'Zapis lokalny niedostępny',
    },
  },
  units: {
    panels: { one: 'formatka', few: 'formatki', many: 'formatek', other: 'formatki' },
    errors: { one: 'błąd', few: 'błędy', many: 'błędów', other: 'błędu' },
    warnings: { one: 'ostrzeżenie', few: 'ostrzeżenia', many: 'ostrzeżeń', other: 'ostrzeżenia' },
    sizes: { one: 'rozmiar', few: 'rozmiary', many: 'rozmiarów', other: 'rozmiaru' },
  },
  /** Teksty dokumentów PDF (karty wierceń, szablony 1:1, instrukcja). */
  pdf: {
    calibration: {
      title: 'Kalibracja wydruku 1:1',
      printHint: 'Drukuj w skali 100% („Rzeczywisty rozmiar”), bez dopasowania do strony.',
      squareLabel: (sideMm: number) => `${formatNumber(sideMm)} × ${formatMm(sideMm)}`,
      squareCheck: (sideMm: number) => `Sprawdź: po wydruku w skali 100% bok kwadratu ma ${formatMm(sideMm)}`,
      rulerCaption: (lengthMm: number, stepMm: number) =>
        `Linijka kontrolna ${formatMm(lengthMm)}, podziałka co ${formatMm(stepMm)}`,
    },
  },
} as const;

export type StepKey = keyof typeof pl.steps;
export type ViewModeKey = keyof typeof pl.viewModes;

/** Tekst diagnostyki silnika, niezależny od sposobu jej prezentacji. */
export function formatBuildDiagnostic(key: string, params: Readonly<Record<string, string | number>>): string {
  switch (key) {
    case 'catalog.missingBoard':
      return `W katalogu brakuje płyty „${String(params.id ?? '')}”.`;
    case 'carcass.dimensions':
      return 'Sprawdź wymiary szafy oraz wysokość i cofnięcie cokołu.';
    case 'carcass.envelope':
      return 'Bryła lub poziom nie mieści się w wymiarach szafy.';
    case 'carcass.unsupported':
      return 'Ten wariant konstrukcji nie jest jeszcze obsługiwany.';
    case 'back.dimensions':
      return 'Wymiary szafy są za małe na przybite plecy.';
    case 'back.sheet':
      return 'Plecy nie mieszczą się w dostępnym arkuszu.';
    case 'back.partition':
      return 'Podział pleców wymaga przegrody podpierającej obie części.';
    default:
      return `Sprawdź konfigurację szafy (${key}).`;
  }
}

type Params = EditRefusal['params'];

function num(params: Params, key: string): number {
  const value = params[key];
  return typeof value === 'number' ? value : Number(value);
}

function str(params: Params, key: string): string {
  return String(params[key] ?? '');
}

/** Komunikaty odmowy wykonania komendy edycji (pokazywane np. w powiadomieniu). */
const EDIT_REFUSALS: Readonly<Record<EditRefusalCode, (p: Params) => string>> = {
  invalidCommand: (p) => `Niepoprawne dane polecenia: ${str(p, 'details')}`,
  unitNotFound: (p) => `Nie znaleziono mebla „${str(p, 'unitId')}”.`,
  nodeNotFound: (p) => `Nie znaleziono elementu układu „${str(p, 'nodeId')}”.`,
  tierNotFound: (p) => `Nie znaleziono poziomu bryły „${str(p, 'tierId')}”.`,
  frontNotFound: (p) => `Nie znaleziono frontu „${str(p, 'frontId')}”.`,
  notCell: () => 'Ten obszar jest już podzielony — wybierz pojedynczą komórkę.',
  notSplit: () => 'Ten obszar nie jest podzielony.',
  notSlidingFront: () => 'Ten front nie jest drzwiami przesuwnymi.',
  dividerKindMismatch: (p) =>
    str(p, 'axis') === 'x'
      ? 'Kolumny rozdziela przegroda (albo dzielnik wirtualny), nie półka.'
      : 'Komórkę w pionie dzieli półka (albo dzielnik wirtualny), nie przegroda.',
  dividerIndexOutOfRange: (p) => `Nie ma dzielnika nr ${num(p, 'index') + 1} (dzielników: ${num(p, 'count')}).`,
  sizesCountMismatch: (p) =>
    `Podaj ${countOf(num(p, 'expected'), pl.units.sizes)} (podano ${formatNumber(num(p, 'actual'))}).`,
  mergeNeedsCells: () => 'Scalić można tylko dwie sąsiednie komórki, które nie są dalej podzielone.',
  mergeBothHaveInserts: () => 'Obie komórki mają wyposażenie — usuń je z jednej z nich przed scaleniem.',
  nodeHasFront: () => 'Tę komórkę zakrywa front — najpierw usuń albo przenieś front.',
  anchorNotAllowed: () => 'Do zakładki skrzydeł można przypiąć tylko przegrodę w głównym podziale kolumn.',
  anchorTaken: (p) => `Do zakładki ${num(p, 'index') + 1} jest już przypięta przegroda.`,
  tierHasSlidingFront: () => 'Ten poziom bryły ma już drzwi przesuwne.',
  tooDeep: (p) => `Za dużo zagnieżdżonych podziałów (maks. ${num(p, 'max')} poziomów).`,
  limitReached: (p) => `Osiągnięto limit (${num(p, 'limit')}).`,
};

export function editRefusalMessage(refusal: EditRefusal): string {
  return EDIT_REFUSALS[refusal.code](refusal.params);
}

/** Komunikat błędu odczytu pliku projektu: tytuł i szczegóły (np. ścieżki błędów schematu). */
export function decodeErrorMessage(error: DecodeError): { title: string; details: string[] } {
  switch (error.kind) {
    case 'notJson':
      return { title: 'Plik nie jest poprawnym plikiem JSON.', details: [] };
    case 'notProjectFile':
      return { title: 'To nie jest plik projektu konfiguratora mebli.', details: formatIssues(error.issues) };
    case 'newerVersion':
      return {
        title: `Plik zapisano w nowszej wersji aplikacji (schemat ${error.version}, obsługiwany ${error.supported}). Zaktualizuj aplikację.`,
        details: [],
      };
    case 'missingStep':
      return {
        title: `Brak migracji projektu z wersji ${error.from} — plik jest zbyt stary albo uszkodzony.`,
        details: [],
      };
    case 'stepFailed':
      return { title: `Migracja projektu z wersji ${error.from} nie powiodła się.`, details: [error.message] };
    case 'invalidProject':
      return { title: 'Plik projektu jest uszkodzony.', details: formatIssues(error.issues) };
  }
}
