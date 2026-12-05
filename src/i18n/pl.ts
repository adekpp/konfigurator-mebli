/**
 * Teksty interfejsu i formatowanie po polsku.
 *
 * Moduł czysty (bez DOM): używany przez UI, walidację i eksport. Komunikaty diagnostyk
 * korzystają z parametrów zwracanych przez reguły silnika.
 */
import type { EditRefusal, EditRefusalCode } from '@/core/edit/commands';
import type { DecodeError } from '@/core/model/file';
import { formatIssues } from '@/core/model/issues';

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
    niche: 'Wnęka',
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
    nesting: 'Rozkrój',
  },
  drawing: {
    frontWithDoors: 'Rzut z przodu z drzwiami',
    frontWithoutDoors: 'Rzut z przodu bez drzwi',
    showDoors: 'Pokaż drzwi',
    scrollRegion: 'Rysunek szafy',
    dimensionsMm: 'Wymiary w mm',
    unavailable: 'Rysunek pojawi się po poprawnym obliczeniu geometrii korpusu.',
  },
  shell: {
    stepsHeading: 'Kroki',
    inspectorHeading: 'Inspektor',
    inspectorEmpty: 'Zaznacz element, aby zobaczyć jego wymiary, materiał i obróbki.',
    noWarnings: 'Brak ostrzeżeń',
    sheets: 'Arkusze',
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
    presets: {
      r1a: 'R1a · 2 skrzydła',
      r1b: 'R1b · 3 skrzydła',
      r2: 'R2 · nadstawki i szuflady',
      r3: 'R3 · drzwi uchylne i szuflady',
    },
    addSliding: 'Dodaj drzwi przesuwne',
    noSlidingSystem: 'Brak dostępnego systemu drzwi przesuwnych.',
    slidingSystem: 'System drzwi',
    leafCount: 'Liczba skrzydeł',
    automatic: 'Automatycznie',
    softClose: 'Domykacze',
    numberRange: (min: number, max: number, whole: boolean) =>
      `Wpisz wartość od ${formatNumber(min)} do ${formatMm(max)}${whole ? ' w pełnych milimetrach.' : '.'}`,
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
export function formatBuildDiagnostic(key: string, params: Params): string {
  const mm = (field: string) => formatMm(num(params, field));
  const text = (field: string) => str(params, field);
  const dimensions = (length: string, width: string) => `${formatNumber(num(params, length))} × ${mm(width)}`;

  switch (key) {
    case 'material.edgeTooNarrow':
      return `Obrzeże „${text('name')}” ma szerokość ${mm('width')}, a płyta grubość ${mm('thickness')}. Wybierz szersze obrzeże w ustawieniach materiałów.`;
    case 'material.overrideThickness':
      return `Płyta „${text('name')}” ma grubość ${mm('actual')}, a ta formatka wymaga ${mm('required')}. Zmień materiał całej roli lub wybierz płytę o tej samej grubości.`;
    case 'catalog.missingBoard':
      return `W katalogu brakuje płyty „${text('id')}”.`;
    case 'catalog.missingEdgeBand':
      return `W katalogu brakuje obrzeża „${text('id')}”.`;
    case 'catalog.missingConnector':
      return `W katalogu brakuje systemu złączy „${text('id')}”.`;
    case 'catalog.unverified':
      return `Przed zamówieniem potwierdź u dostawcy dane pozycji „${text('name') || text('id')}”.`;
    case 'carcass.dimensions':
      return 'Sprawdź wymiary szafy oraz wysokość i cofnięcie cokołu.';
    case 'carcass.envelope':
      return 'Bryła lub poziom nie mieści się w wymiarach szafy.';
    case 'carcass.ceiling':
      return `Górna krawędź tego korpusu wypada na wysokości ${mm('height')}, a sufit ma ${mm('ceiling')}. Zmień wysokość mebla lub miejsca montażu.`;
    case 'carcass.widthSplit':
    case 'carcass.heightSplit': {
      const subject = key === 'carcass.widthSplit' ? 'szerokości brył' : 'wysokości poziomów';
      const size = key === 'carcass.widthSplit' ? 'szerokość' : 'wysokość';
      if (text('reason') === 'segmentUnderconstrained')
        return `Suma stałych ${subject} to ${mm('fixed')}, a dostępna ${size} to ${mm('extent')}. Zwiększ wymiar lub ustaw udział proporcjonalny.`;
      if (text('reason') === 'segmentOverconstrained')
        return `Suma stałych ${subject} wynosi ${mm('fixed')} i przekracza dostępną ${size} ${mm('extent')}.`;
      return `Przy dostępnej ${key === 'carcass.widthSplit' ? 'szerokości' : 'wysokości'} ${mm('extent')} co najmniej jeden korpus nie ma miejsca. Sprawdź podział ${subject}.`;
    }
    case 'carcass.unsupported':
      return 'Ten wariant konstrukcji nie jest jeszcze obsługiwany.';
    case 'niche.fixing':
      return `Brakuje dostępnego miejsca na mocowanie elementu ${text('part')}. Zmień podział wnętrza lub wymiary zabudowy.`;
    case 'niche.support':
      return 'Sprawdź szerokość bocznych maskownic, wysokość blendy i miejsce na podparcie płyty toru. Mocowania przewidziano dla płyt 16–20 mm.';
    case 'niche.fit':
      return 'Po odjęciu luzów i strefy drzwi brakuje miejsca na korpus w obsługiwanym zakresie wymiarów.';
    case 'niche.obstacle':
      return `Przeszkoda „${text('name')}” przecina ${text('part')}. Skoryguj pomiar lub układ zabudowy.`;
    case 'niche.singleFront':
      return 'Zabudowa wnękowa korzysta z jednej grupy wspólnych drzwi przed korpusami.';
    case 'niche.ceiling':
      return `Wysokość w płaszczyźnie toru zmienia się od ${mm('min')} do ${mm('max')}. Wyrównaj podłoża i ponów pomiar lub wybierz poziomą płytę nośną.`;
    case 'module.fit':
      return 'Brakuje dostępnego miejsca na komplet śrub do połączenia tych korpusów. Sprawdź podział i układ płyt.';
    case 'module.grip':
      return `Łączna grubość stykających się płyt (${mm('thick')}) leży poza zakresem dostępnych złączy Hettich VHS. Dobierz odpowiednie płyty lub inne złącze.`;
    case 'carcass.heightPrecision':
      return `Bok korpusu o wysokości ${mm('height')} nie mieści się w dokładności cięcia ${mm('precision')}. Dopasuj wysokość poziomu albo wybierz dokładniejszy profil hurtowni.`;
    case 'back.grooveFit':
      return 'Sprawdź wpust. HDF musi być cieńszy od rowka, głębokość musi przekraczać luz 1 mm, a za rowkiem i pod jego dnem musi zostać co najmniej 2 mm płyty.';
    case 'back.dimensions':
      return 'Wymiary szafy są za małe na wybrane plecy.';
    case 'back.sheet':
      return 'Plecy nie mieszczą się w dostępnym arkuszu.';
    case 'back.partition':
      return 'Podział pleców wymaga przegrody podpierającej obie części.';
    case 'back.split':
      return `Podzielono plecy na ${countOf(num(params, 'count'), { one: 'część', few: 'części', many: 'części', other: 'części' })}.`;
    case 'sliding.system':
      return `W katalogu brakuje systemu drzwi przesuwnych „${text('id')}”.`;
    case 'sliding.geometry':
      return `Nie da się wyliczyć skrzydeł dla otworu ${dimensions('s', 'h')}. Sprawdź wymiary i liczbę skrzydeł.`;
    case 'sliding.frontDepth':
      return `W korpusie jest ${mm('depth')} głębokości. Na tory z luzem potrzeba ${mm('required')}.`;
    case 'sliding.rearRequiresOpenWardrobe':
      return 'Drzwi od tyłu wymagają szafy wolnostojącej bez pleców. W ustawieniach korpusu wybierz „Plecy → Brak”.';
    case 'sliding.twoSidedDepth':
      return `Szafa ma ${mm('depth')} głębokości. Tory z luzem zajmują ${mm('front')} od przodu i ${mm('rear')} od tyłu. Zwiększ głębokość powyżej ${formatMm(num(params, 'front') + num(params, 'rear'))}, żeby zostało miejsce na wnętrze.`;
    case 'sliding.filling':
      return `Skrzydło ${text('leaf')} wymaga jednego wypełnienia z płyty zgodnego z systemem drzwi.`;
    case 'sliding.fillingBoard':
      return `Płyta „${text('id')}” nie pasuje do skrzydła ${text('leaf')}. Wybierz płytę wiórową o nominalnej grubości ${mm('thickness')}.`;
    case 'sliding.trackStock':
      return `Brakuje odcinka handlowego toru „${text('id')}” na cięcie o długości ${mm('length')}.`;
    case 'sliding.handleStock':
      return `Brakuje odcinka handlowego profilu uchwytu „${text('id')}” na cięcie o długości ${mm('length')}. Zmniejsz wysokość skrzydła.`;
    case 'sliding.railStock':
      return `Brakuje odcinka handlowego kątownika „${text('id')}” na cięcie o długości ${mm('length')}.`;
    case 'sliding.frameHeights':
      return `Wypełnienia skrzydła ${params.leaf} muszą wypełnić ramę razem z łącznikami. Zmień wysokości lub ustaw przynajmniej jeden podział proporcjonalny.`;
    case 'sliding.frameMaterial':
      return `Sprawdź materiał wypełnienia ${params.section} w skrzydle ${params.leaf}. RAMA przyjmuje płytę 16 lub 18 mm oraz szkło lub lustro 4 mm ze zgodnym klinem.`;
    case 'sliding.frameSoftClose':
      return 'Instrukcja RAMA na torze GAMA opisuje wariant bez domykacza. Wyłącz domykacz dla tego systemu.';
    case 'sliding.softCloseUnsupported':
      return 'Wybrany wariant Gemini 18 Focus II C jest dostępny bez domykaczy. Wyłącz je w ustawieniach drzwi.';
    case 'sliding.pocketsFit':
      return `Na tej płycie nie zmieszczą się gniazda wózków. Płyta musi mieć ponad ${mm('minWidth')} szerokości i ${mm('minHeight')} wysokości. Powiększ skrzydło lub wybierz mniej skrzydeł.`;
    case 'sliding.trackScrews':
      return `Tor „${text('id')}” o długości ${mm('length')} jest za krótki na wymagany rozstaw wkrętów.`;
    case 'sliding.leafSize':
      return `Skrzydło ${dimensions('width', 'height')} nie mieści się w otworze. Sprawdź wymiary korpusu lub liczbę skrzydeł.`;
    case 'sliding.leafCount':
      return `Obliczono ${text('count')} skrzydeł. Instrukcja tego wariantu opisuje od 2 do ${text('limit')}. Zmień liczbę skrzydeł przed zamówieniem.`;
    case 'sliding.leafWeight':
      return `Samo wypełnienie skrzydła waży ${formatNumber(num(params, 'kg'))} kg. Limit dla całego skrzydła wynosi ${formatNumber(num(params, 'limit'))} kg.`;
    case 'layout.missingBoard':
      return `W katalogu brakuje płyty „${text('id')}” użytej we wnętrzu szafy.`;
    case 'layout.missingOverlap':
      return `Brakuje zakładki ${num(params, 'index') + 1}, do której była przypięta przegroda. Sprawdź położenie przegród po zmianie liczby skrzydeł.`;
    case 'layout.split':
      return layoutSplitMessage(text('reason'));
    case 'layout.dividerDimensions':
      return 'Przegroda lub półka nie mieści się w wybranym miejscu. Sprawdź wymiary komórki i cofnięcie elementu.';
    case 'layout.depth':
      return 'Po uwzględnieniu torów brakuje miejsca na wnętrze. Zwiększ głębokość szafy.';
    case 'layout.missingRailSystem':
      return `W katalogu brakuje systemu drążka „${text('id')}”.`;
    case 'layout.missingRailProfile':
      return `W katalogu brakuje profilu drążka „${text('id')}”.`;
    case 'layout.railSupportHeight':
      return `Wybrana podpora środkowa wymaga osi ${mm('offset')} pod stałą płytą. Wyczyść pole osi lub wpisz ten wymiar.`;
    case 'layout.railLowerSupport':
      return `Dolny drążek ma rozpiętość ${mm('width')}. Na dwóch wspornikach może mieć do ${mm('limit')}. Zwęź komorę przegrodą albo podziel ją półką stałą i ustaw drążki osobno w obu komorach.`;
    case 'layout.railCeiling':
      return 'Podpora pośrednia drążka wymaga zamocowania pod wieńcem lub półką stałą. Sprawdź podziały komory.';
    case 'layout.railSupport':
      return 'Gniazdo drążka wymaga mocowania do boku lub pełnej przegrody. Sprawdź podział komórki i głębokość przegrody.';
    case 'layout.railSupportEdge':
      return `Drążek o przekroju ${mm('width')} × ${mm('height')} wypada zbyt blisko krawędzi płyty. Zmniejsz cofnięcie przegrody albo zmień układ drążków.`;
    case 'layout.railDimensions':
      return 'Drążek nie mieści się w tej komórce. Sprawdź jej wymiary i położenie drążka pod półką.';
    case 'joint.minConnectors':
      return `Nie ma miejsca na wymaganą liczbę złączy (${text('min')}). Sprawdź wymiary łączonych formatek i położenie otworów.`;
    case 'shelf.pinFit':
      return 'Nie można rozmieścić podpórek półki. Sprawdź przestrzeń przy bokach, przegrodach i torach.';
    case 'shelf.sag':
      return `Półka o rozpiętości ${mm('span')} może się uginać. Zalecana rozpiętość dla tej płyty to najwyżej ${mm('limit')}. Użyj grubszej płyty lub dodaj przegrodę.`;
    case 'rail.clearance':
      return `Pod drążkiem jest ${mm('height')} wolnej wysokości. Na krótkie ubrania potrzeba co najmniej ${mm('minimum')}.`;
    case 'rail.clearanceMeasured':
      return `Pod drążkiem jest ${mm('height')} wolnej wysokości, a ubrania na wieszakach potrzebują ${mm('minimum')}. Zwiększ wysokość komory albo przesuń drążek wyżej.`;
    case 'rail.clearanceLevels':
      return `Na ubrania pod każdym drążkiem przypada ${mm('height')}. Dwa poziomy z miejscem po ${mm('minimum')} wymagają komory o wysokości ${mm('required')}, a jest ${mm('total')}. Zwiększ wysokość komory, wpisz wymiary krótszych ubrań albo wybierz jeden poziom.`;
    case 'leg.system':
      return 'Wybierz katalogowy model nóżek w ustawieniach podstawy.';
    case 'leg.height':
      return `Ustaw wysokość nóżek od ${mm('min')} do ${mm('max')}.`;
    case 'leg.space':
      return 'Brakuje miejsca na płytki mocujące nóżki lub na ich wkręty. Sprawdź wymiary i grubość wieńca dolnego oraz położenie rowka pleców.';
    case 'leg.load':
      return `Sprawdź dopuszczalne obciążenie nóżek ${text('name')} dla masy mebla z zawartością.`;
    case 'drawer.facadeCollision':
      return 'Sąsiednie fronty szuflad stykają się lub zachodzą na siebie podczas wysuwu. Zwiększ szczelinę pomiędzy frontami lub przy krawędzi modułu.';
    case 'drawer.facadeFit':
      return 'Sprawdź wymiary frontu, szczeliny, grubość płyty i mocowanie uchwytu.';
    case 'drawer.unknownSystem':
      return 'Wybierz obsługiwany system szuflad i długość prowadnic.';
    case 'accessory.sku':
      return `Nie znaleziono pasującego wariantu wyposażenia (${params.id}). Wybierz pozycję z listy.`;
    case 'accessory.width':
      return `Wyposażenie wymaga światła ${params.min}–${params.max} mm. Ta komora ma ${params.width} mm.`;
    case 'accessory.depth':
      return `Brakuje głębokości do montażu wyposażenia. Strefa użytkowa ma ${params.depth} mm. Sprawdź głębokość i położenie mocowań (wymagane ${params.required} mm).`;
    case 'accessory.height':
      return 'Wyposażenie nie mieści się na wybranej wysokości. Zmień jego położenie lub wysokość komory.';
    case 'accessory.params':
      return `Wyposażenie ma parametry spoza wybranego modelu: ${params.names}. Sprawdź zapis i ustawienia zestawu.`;
    case 'accessory.load':
      return `Planowane obciążenie windy musi mieścić się w zakresie 0–${params.max} kg.`;
    case 'accessory.headroom':
      return 'Zostaw co najmniej 30 mm nad podniesionym pantografem.';
    case 'accessory.sweep':
      return 'Opuszczany pochwyt windy koliduje z dolną granicą komory lub podłogą. Podnieś mechanizm albo zwiększ wysokość komory.';
    case 'accessory.passage':
      return 'Wyposażenie wymaga wolnego przejścia przez front na całą szerokość komory. Zmień układ drzwi lub komory.';
    case 'accessory.support':
      return 'Oba mocowania potrzebują fizycznych boków lub przegród na całej wysokości i głębokości mocowania. Zmień podział komory.';
    case 'drawer.metalMaterials':
      return 'TANDEMBOX wymaga płyty wiórowej 16 mm na dno i tył. Sprawdź materiał przypisany tym formatkom.';
    case 'drawer.metalWidth':
      return 'Światło po dystansach musi umożliwić cięcie frontu LW − 132 mm z profilu 1036 mm.';
    case 'drawer.metalPrecision':
      return 'Dokładność cięcia musi pozwalać wykonać wymiary dna i tyłu Blum dla wybranego światła.';
    case 'drawer.metalDepth':
      return 'TANDEMBOX wymaga głębokości co najmniej NL + 3 mm za przeszkodami. Skróć prowadnice lub pogłęb komorę.';
    case 'drawer.metalLength':
      return 'Wybierz długość z dostępnej tabeli prowadnic Blum 578M.';
    case 'drawer.metalHeight':
      return `Na tę szufladę TANDEMBOX potrzebne jest co najmniej ${mm('minimum')} wysokości.`;
    case 'drawer.runnerCollision':
      return 'Wkręt prowadnicy koliduje z innym mocowaniem lub ma zbyt małą grubość podparcia. Zmień poziom szuflady albo dystanse.';
    case 'drawer.metalCheck':
      return 'Limit 30 kg obejmuje całą ruchomą szufladę z zawartością. Zważ gotowy zestaw. Punkty na kartach wyznaczają mocowania, a docelowy pilot i wkręty do dna oraz tyłu dobierz do zakupionych okuć.';
    case 'hinge.system':
      return 'Wybierz system zawiasów z katalogu.';
    case 'hinge.material':
      if (
        typeof params.thickness === 'number' &&
        typeof params.system === 'string' &&
        typeof params.min === 'number' &&
        typeof params.max === 'number'
      ) {
        const range = params.min === params.max ? mm('max') : `${formatNumber(params.min)}–${mm('max')}`;
        return `Wybrana płyta na front ma ${mm('thickness')} grubości. Do zawiasów „${text('system')}” wybierz płytę wiórową lub MDF o grubości ${range}.`;
      }
      return 'Front wymaga płyty wiórowej lub MDF o grubości 16–18 mm.';
    case 'hinge.support':
      return 'Od strony zawiasów potrzebny jest ciągły bok lub przegroda dochodząca do frontu korpusu.';
    case 'hinge.overlap':
      return 'W tym miejscu nakładają się fronty. Wybierz osobne komory albo usuń inne drzwi z tego obszaru.';
    case 'hinge.size': {
      if (num(params, 'width') <= 0 || num(params, 'height') <= 0) {
        return `Po odjęciu szczelin miejsce na skrzydło ma ${dimensions('width', 'height')}. Powiększ obszar frontu w edytorze wnętrza.`;
      }
      const side = text('side');
      const leaf = side === 'L' ? 'Lewe skrzydło' : side === 'R' ? 'Prawe skrzydło' : 'Skrzydło';
      const system = `„${text('system')}”`;
      const tooWide = typeof params.widthLimit === 'number';
      const tooTall = typeof params.heightLimit === 'number';
      const tooLow = typeof params.heightRequired === 'number';
      const tooHeavy = typeof params.massLimit === 'number';
      const details = [`${leaf} ma ${mm('width')} szerokości i ${mm('height')} wysokości.`];
      if (tooWide) details.push(`Zawiasy ${system} obsługują szerokość do ${mm('widthLimit')}.`);
      if (tooTall) details.push(`Zawiasy ${system} obsługują wysokość do ${mm('heightLimit')}.`);
      if (tooLow)
        details.push(
          `Przy tej szerokości potrzebna jest wysokość powyżej ${mm('heightRequired')}, żeby rozmieścić zawiasy.`,
        );
      if (tooHeavy) {
        const kg = (field: string) => `${formatNumber(num(params, field), 2)} kg`;
        details.push(
          `Szacowana masa płyty to ${kg('mass')}, a do doboru zawiasów przyjmujemy ${kg('designMass')} z ${text('reserve')}% zapasu. Limit systemu ${system} przy tej wysokości to ${kg('massLimit')}.`,
        );
      }
      if (tooTall)
        details.push('Obniż obszar frontu w edytorze wnętrza lub podziel komorę półką stałą i przypisz osobne fronty.');
      if (tooWide || tooLow) {
        details.push(
          typeof params.pairWidth === 'number'
            ? `W polu „Skrzydła uchylne” wybierz „Para lewa i prawa”, by uzyskać po ${mm('pairWidth')} na skrzydło, lub zwęź obszar frontu.`
            : tooLow && !tooTall
              ? 'W edytorze wnętrza zwiększ wysokość obszaru frontu lub go zwęź.'
              : 'Zwęź obszar frontu w edytorze wnętrza.',
        );
      }
      if (tooHeavy && !tooWide && !tooTall)
        details.push('W kroku „Materiały” wybierz lżejszą płytę dla frontów lub zmniejsz ich szerokość.');
      return details.join(' ');
    }
    case 'hinge.overlay':
      return `Dla tej szczeliny wymagane odsunięcie puszki B wynosi ${mm('b')}. Sprawdź system zawiasów i ustawienia nawiercania hurtowni.`;
    case 'hinge.positions':
      return 'W dostępnym miejscu nie mieszczą się wszystkie prowadniki. Sprawdź półki, sąsiednie zawiasy, wkręty i dystanse szuflady.';
    case 'hinge.pull':
      return 'Sprawdź uchwyt i miejsce jego montażu na froncie.';
    case 'hinge.pullSize':
      return `Pionowy uchwyt ma ${mm('length')} długości, a front ${mm('height')} wysokości. Wybierz krótszy uchwyt albo powiększ front.`;
    case 'drawer.unsupportedFront':
      return 'Nie można sprawdzić przejścia przez drzwi tej komory. Sprawdź wymiary, zawiasy i miejsce montażu frontu.';
    case 'drawer.weight':
      return `Same płyty szuflady ważą ${formatNumber(num(params, 'mass'), 1)} kg przy limicie prowadnic ${text('limit')} kg. Zmniejsz szufladę lub wybierz lżejszy materiał.`;
    case 'drawer.depth':
      return 'Za drzwiami brakuje głębokości na wybraną prowadnicę i 10 mm zapasu. Skróć prowadnicę lub pogłęb szafę.';
    case 'drawer.undermountDepth':
      return `Na szufladę zostało ${mm('actual')} głębokości. Wybrany układ wymaga ${mm('required')}. Pogłęb komorę lub wybierz krótszą prowadnicę z dostępnej listy.`;
    case 'drawer.undermountPrecision':
      return 'Przy tej dokładności cięcia nie da się zachować szerokości skrzynki wymaganej przez prowadnice ukryte. Wybierz dokładniejsze cięcie lub zmień szerokość komory.';
    case 'drawer.undermountLength':
      return 'Wybierz długość z dostępnych wariantów prowadnicy ukrytej.';
    case 'drawer.undermountMaterials':
      return 'Ta skrzynka wymaga płyty 16 mm i pełnego zestawu okuć. Sprawdź materiał i wybrany system szuflad.';
    case 'drawer.undermountJoint':
      return 'Brakuje miejsca na wkręty skrzynki lub prowadnic. Sprawdź grubość boków i dystansów oraz wysokość szuflady.';
    case 'drawer.undermountHeight':
      return `Na szufladę przydzielono ${mm('actual')} wysokości. Skrzynka, prowadnice i prześwit wymagają ${mm('required')}. Zwiększ wysokość tej szuflady.`;
    case 'drawer.undermountCheck':
      return 'Sprawdź położenie sprzęgieł i tylnego mocowania z rysunkiem kupionego systemu. Karty wskazują pozycje wkrętów prowadnic.';
    case 'drawer.width': {
      const length = typeof params.runnerLength === 'number' ? ` ${mm('runnerLength')}` : '';
      const fix =
        typeof params.automaticLength === 'number'
          ? `W polu „Długość prowadnic” wybierz „Automatycznie”, aby dobrać prowadnice ${mm('automaticLength')}.`
          : 'Zwęź komorę albo wybierz inny system szuflad.';
      return `Prowadnice${length} są za krótkie dla tak szerokiej szuflady. ${fix}`;
    }
    case 'drawer.widthNarrow':
      return 'W tej komorze brakuje miejsca na szufladę i prowadnice. Poszerz komorę.';
    case 'drawer.precision':
      return 'Krok cięcia nie zapewnia luzu 12,5–12,9 mm na obie prowadnice z osobna. Wybierz dokładniejsze cięcie lub zmień szerokość komory.';
    case 'drawer.passage':
      return 'Skrzydła zasłaniają przejście szuflady. Dopasuj przegrodę do otwarcia lub zmień dystanse.';
    case 'drawer.spacerThickness':
      return `Dystans składa się z warstw płyty korpusu po ${mm('thickness')}. Wybierz ich wielokrotność lub dobór automatyczny.`;
    case 'drawer.support':
      return 'Prowadnice wymagają fizycznego boku lub przegrody po obu stronach na całej długości. Zastąp podział wirtualny przegrodą lub zmniejsz jej cofnięcie.';
    case 'drawer.materials':
      return 'Wybierz płytę na skrzynkę, HDF na dno i kompletne okucia montażowe.';
    case 'drawer.stackHeight':
    case 'drawer.height':
      return 'Szuflady nie mieszczą się na wysokość. Dopasuj wysokość lub liczbę szuflad.';
    case 'drawer.joint':
      return 'Brakuje miejsca na konfirmaty poza pasem prowadnicy. Zwiększ wysokość szuflady lub szerokość jej czoła.';
    case 'drawer.length':
      return 'Wybierz długość z dostępnych wariantów prowadnicy H45 PRESTIGE.';
    case 'drawer.dimensions':
      return 'Sprawdź wymiary skrzynki i grubości materiałów.';
    case 'drawer.checkFit':
      return 'Przed montażem zmierz światło i gotową skrzynkę. Sprawdź luz 12,5–12,9 mm na każdą prowadnicę oraz wkręty dobrane do grubości płyty.';
    case 'hanging.depth':
      return num(params, 'depth') < num(params, 'minimum')
        ? `Na wieszaki jest ${mm('depth')} głębokości. Zwiększ ją do co najmniej ${mm('minimum')}.`
        : `Głębokość na wieszaki wynosi ${mm('depth')}. Sprawdź, czy ubrania mieszczą się za drzwiami.`;
    case 'hanging.depthRows':
      return `Wnętrze ma ${mm('depth')} głębokości, czyli ${mm('perRow')} na rząd. Dwa rzędy po ${mm('minimum')} wymagają ${mm('required')} w środku. Przy tych samych drzwiach pogłęb szafę o co najmniej ${mm('shortfall')}, wpisz zmierzoną głębokość ubrań na wieszakach albo wybierz jeden rząd.`;
    case 'partition.underOverlap':
      if (text('side') === 'rear')
        return `Z tyłu liczba zakładek skrzydeł bez przegród wynosi ${text('count')}. Sprawdź dostęp do komór po rozsunięciu drzwi lub zmień liczbę skrzydeł w kroku Drzwi przesuwne → Tył.`;
      return num(params, 'count') === 1
        ? 'Pod jedną zakładką skrzydeł brakuje przegrody. Dopasuj układ wnętrza do drzwi.'
        : `Pod ${text('count')} zakładkami skrzydeł brakuje przegród. Dopasuj układ wnętrza do drzwi.`;
    case 'partition.sync':
      return 'Ustaw przegrody pod zakładkami';
    case 'standUp':
      return `Do postawienia zmontowanej szafy potrzeba ${mm('required')}, a sufit ma ${mm('ceiling')}. Sprawdź, czy możesz zmniejszyć wysokość szafy lub zmontować ją na stojąco.`;
    case 'upright.height':
      return `Montaż pionowy wymaga ${mm('required')} na stanowisku i w docelowym miejscu, a sufit ma ${mm('ceiling')}.`;
    case 'standUp.lower':
      return num(params, 'maxHeight') > 0 ? `Obniż szafę do ${mm('maxHeight')}` : 'Obniż szafę';
    case 'wallFixing':
      return 'Włącz mocowanie do ściany, aby zabezpieczyć szafę przed przewróceniem.';
    case 'sliding.twoSidedMounting':
      return 'Ustal z wykonawcą, jak usztywnić i zamocować szafę bez pleców. Zapisz opis w kroku Drzwi przesuwne → Tył → Usztywnienie i mocowanie szafy.';
    case 'part.minSize':
      return `Formatka do cięcia ma ${dimensions('l', 'w')}. Minimalny wymiar w profilu hurtowni to ${dimensions('long', 'short')}.`;
    case 'body.maxWidth':
      return `Wieniec do cięcia ma ${mm('l')} długości. Dostępna długość arkusza po okrawaniu to ${mm('maxL')}.`;
    case 'part.sheetFit':
      return `Formatka do cięcia ma ${dimensions('l', 'w')}. Nie mieści się w arkuszu po okrawaniu (${dimensions('maxL', 'maxW')}).`;
    default:
      return `Sprawdź konfigurację szafy (${key}).`;
  }
}

function layoutSplitMessage(reason: string): string {
  switch (reason) {
    case 'segmentOverconstrained':
      return 'Zadane rozmiary komórek i grubości dzielników przekraczają dostępny wymiar wnętrza.';
    case 'segmentUnderconstrained':
      return 'Po podziale zostaje wolne miejsce. Zmień rozmiar komórki lub dopuść jej dopasowanie do wnętrza.';
    case 'nonPositiveChild':
      return 'Po podziale co najmniej jedna komórka nie ma wolnego miejsca.';
    case 'invalidAnchor':
      return 'Położenie przegrody przypiętej do zakładki nie pasuje do podziału. Sprawdź szerokość szafy i liczbę skrzydeł.';
    default:
      return 'Nie można podzielić wnętrza przy tych wymiarach. Sprawdź rozmiary komórek i położenie przegród.';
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
  bodyNotFound: (p) => `Nie znaleziono bryły „${str(p, 'bodyId')}”.`,
  tierNotFound: (p) => `Nie znaleziono poziomu bryły „${str(p, 'tierId')}”.`,
  tierBase: () => 'Dolny korpus musi pozostać w bryle. Wybierz nadstawkę do usunięcia.',
  tierHeight: () => 'Podaj dodatnią wysokość nadstawki w pełnych milimetrach.',
  tierSpace: (p) =>
    `Wysokość nadstawki musi być mniejsza niż ${formatMm(num(p, 'height'))}, aby pozostało miejsce na dolny korpus.`,
  tierUnitHeight: (p) =>
    `Wynikowa wysokość mebla (${formatMm(num(p, 'height'))}) musi mieścić się w zakresie ${num(p, 'min')}–${num(p, 'max')} mm i być podana w pełnych milimetrach.`,
  tierStackFit: (p) =>
    `Poziomy w bryle nr ${num(p, 'column')} muszą zmieścić się w wysokości ${formatMm(num(p, 'extent'))}. Sprawdź stałe wymiary, proporcje i dokładność rozkroju.`,
  tierNicheHeight: () => 'Wysokość zabudowy wyznaczają pomiary wnęki. Dodaj nadstawkę w obecnej wysokości.',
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
  tierHasSlidingFront: () => 'Ten poziom bryły ma już drzwi przesuwne po tej stronie.',
  rearSlidingNeedsOpenBack: () => 'Drzwi z tyłu wymagają szafy wolnostojącej bez pleców.',
  rearSlidingPresent: () => 'Najpierw usuń drzwi od tyłu w kroku Drzwi przesuwne → Tył.',
  nicheFronts: () =>
    'Zabudowa wnękowa ma jedną wspólną grupę drzwi. Przed zmianą pozostaw najwyżej jeden front przesuwny.',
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
