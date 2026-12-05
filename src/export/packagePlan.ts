import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import { encodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import { hardwareListCsv } from '@/core/outputs/exporters/hardwareList';
import { universalCsv } from '@/core/outputs/exporters/universalCsv';
import { FOCUS_II_POCKET, geminiMachining } from '@/core/outputs/geminiMachining';
import type { SlidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { formatBuildDiagnostic } from '@/i18n/pl';
import type { MaterialLayout } from '@/nesting/materials';
import { version } from '../../package.json';
import { assemblyLimitations } from './assemblyAvailability';
import { boardOrderRows, geminiMachiningNotices } from './boardOrder';
import type { PackageAsset, PackagePlan } from './packageManifest';
import { glazingOrder, slidingDoorOrderCsv } from './slidingDoorFiles';

export type { PackageAsset, PackagePlan } from './packageManifest';

interface PackageInput {
  project: Project;
  design: BuildResult;
  catalog: Catalog;
  doors: SlidingDoorDocuments;
  layouts: readonly MaterialLayout[];
  exportedAt: string;
}

function checkCompleteness({ design, layouts, doors }: PackageInput): void {
  const error = design.diagnostics.find((issue) => issue.severity === 'error');
  if (error) throw new RangeError(formatBuildDiagnostic(error.key, error.params));
  if (!design.cutList.length) throw new RangeError('Projekt nie ma formatek do przygotowania paczki.');
  if (!doors.complete) throw new RangeError('Brakuje pełnych danych drzwi przesuwnych.');
  const missing = [...layouts.flatMap(({ unplaced }) => unplaced), ...doors.unplaced];
  if (missing.length) {
    throw new RangeError(`Rozkrój nie obejmuje elementów: ${missing.map(({ label }) => label).join(', ')}.`);
  }
  const pending = new Set(design.cutList.flatMap(({ partKeys }) => partKeys));
  for (const material of layouts) {
    for (const sheet of material.sheets) {
      for (const placement of sheet.placements) {
        if (!pending.delete(placement.id)) throw new RangeError('Rozkrój nie odpowiada bieżącej liście formatek.');
      }
    }
  }
  if (pending.size) throw new RangeError('Rozkrój nie obejmuje wszystkich formatek projektu.');
}

function filenamePart(raw: string): string {
  return raw
    .toLowerCase()
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

type BoardOrders = ReturnType<typeof boardOrderRows>;
const FOCUS_II_POCKET_FILE = '02_drzwi_przesuwne/c_gniazda_focus_ii.txt';

function focusPocketOrder(doors: SlidingDoorDocuments): string | undefined {
  const panels = doors.fronts
    .filter(({ systemId }) => geminiMachining(systemId) === 'focusII')
    .flatMap(({ leaves }) => leaves.flatMap(({ fillings }) => fillings.filter(({ kind }) => kind === 'board')));
  if (!panels.length) return undefined;

  const { axisFromSide, width, depth, arcCentreAboveBottom, hole } = FOCUS_II_POCKET;
  const height = arcCentreAboveBottom + width / 2;
  return [
    'Gniazda wózków Gemini 18 Focus II C · zlecenie obróbki',
    doors.projectName,
    '',
    ...panels.map(({ label, height, width, thickness }) => `${label} · płyta ${height} × ${width} × ${thickness} mm`),
    '',
    'W każdej z wymienionych płyt przygotuj dwa lustrzane gniazda dolnych wózków WD18C HI-TEC.',
    'Obrabiaj tył płyty (lico A) przy dolnej krawędzi S2, po jednym gnieździe przy D1 i D2.',
    `Według rysunku Sevroll oś każdego gniazda wypada ${axisFromSide} mm od odpowiadającej jej bocznej krawędzi płyty.`,
    `Kieszeń jest otwarta od dołu, ma szerokość ${width} mm, wysokość ${height} mm i głębokość ${depth} mm. Środek łuku znajduje się ${arcCentreAboveBottom} mm nad dołem płyty.`,
    `Nad każdą kieszenią jest otwór Ø${hole.diameter} mm o głębokości ${hole.depth} mm. Jego środek znajduje się na osi gniazda, ${hole.centreAboveBottom} mm nad dołem płyty.`,
    '',
    'Przekaż ten opis razem z instrukcją producenta. Uzgodnij, kto wykona frezowanie płyty i wybrania kątownika MINI. Przed obróbką skrzydeł sprawdź osadzenie wózka z zakupionymi profilami na próbce płyty.',
    'Do ustalenia położeń i wykonania obróbki użyj instrukcji Sevroll oraz szablonu 20191. Szablony 1:1 z aplikacji obejmują pozostałe wiercenia.',
    'Instrukcja producenta, strona 1',
    'https://sevroll.com/wp-content/uploads/2026/05/Instrukcja-montazu-Gemini-18_Linia-Factor-Focus-II.pdf#page=1',
    '',
  ].join('\r\n');
}

function boardCsvFiles({ catalog, project, exportedAt }: PackageInput, boards: BoardOrders): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [prefix, scope] of [
    ['', boards.carcass],
    ['fronty_', boards.fronts],
  ] as const) {
    const groups = Map.groupBy(scope, (row) => JSON.stringify([row.boardId, row.tNom]));
    for (const rows of groups.values()) {
      const first = rows[0];
      if (!first) continue;
      const board = catalog.board(first.boardId);
      const decor = filenamePart(board?.decorCode ?? board?.decor ?? first.boardId) || 'material';
      const base = `01_hurtownia_plyt/formatki_${prefix}${decor}_${filenamePart(String(first.tNom))}`;
      let path = `${base}.csv`;
      for (let index = 2; path in files; index++) path = `${base}_${index}.csv`;
      files[path] = universalCsv({
        rows,
        catalog,
        profile: project.cuttingService,
        projectName: project.name,
        exportedAt,
      });
    }
  }
  return files;
}

function unresolvedItems({ design, catalog }: PackageInput): string[] {
  const lines = new Set<string>();
  for (const issue of design.diagnostics) {
    if (issue.key !== 'catalog.unverified' || typeof issue.params.id !== 'string') continue;
    const id = issue.params.id;
    const entry = catalog.find(id)?.entry;
    const info = entry?.remarks ? ` ${entry.remarks}` : '';
    lines.add(`- ${entry?.name ?? issue.params.name ?? id} [${id}].${info}`);
  }
  return [...lines];
}

function packageReadme(
  input: PackageInput,
  binaries: readonly PackageAsset[],
  glassCount: number,
  hasFronts: boolean,
  hasFocusPockets: boolean,
): string {
  const { project, design, doors, exportedAt } = input;
  const unverified = unresolvedItems(input);
  const warnings = new Set(
    design.diagnostics
      .filter(({ severity }) => severity === 'warning')
      .map(({ key, params }) => formatBuildDiagnostic(key, params)),
  );
  const lines = [
    project.name,
    `Dokumentacja projektu · ${exportedAt}`,
    '',
    'Co zamówić i komu przekazać pliki',
    '',
    '01_hurtownia_plyt — hurtownia płyt',
    ...(hasFronts
      ? [
          'Do zamówienia płyt wybierz formatki.xlsx albo odpowiadające mu pliki CSV. Użyj jednego formatu na zamówienie.',
          'Arkusze „Korpus” obejmują korpus i wnętrze. Arkusze „Fronty” oraz pliki formatki_fronty_*.csv obejmują płyty widocznych frontów i płyty wypełnień drzwi przesuwnych. Możesz wysłać te grupy do różnych wykonawców.',
        ]
      : [
          'Przekaż formatki.xlsx lub pliki CSV dla poszczególnych materiałów i grubości. Oba formaty opisują te same sztuki.',
        ]),
    `Wymiary podano w mm dla profilu „${project.cuttingService.name}”. Długość biegnie wzdłuż słojów. Wymiary gotowe uwzględniają obrzeża.`,
    'Plik rozkroj_podglad.pdf pokazuje orientacyjne rozmieszczenie na arkuszach. Hurtownia ustala ostateczny rozkrój. Etykiety z pliku etykiety.pdf przypisz do wyciętych formatek według ich oznaczeń.',
    '',
    '02_drzwi_przesuwne — drzwi',
  ];
  if (doors.fronts.length) {
    const fillings = doors.fronts.flatMap((front) =>
      front.leaves.flatMap((leaf) => leaf.fillings.map((part) => part.label)),
    );
    lines.push(
      'Gotowe skrzydła zamów na podstawie a_zamowienie_na_wymiar.pdf albo odpowiadającego mu CSV. Zmierz otwór po złożeniu korpusu. Jeśli wykonawca dostarcza wypełnienia, pomiń ich oznaczenia w zamówieniu płyt i szkła. Uzgodnij z nim także dostawę torów i okuć.',
      'Jeśli składasz skrzydła samodzielnie, użyj b_profile_tory_wypelnienia.xlsx jako rozpiski do montażu i cięcia profili. Płyty wypełnień są w grupie „Fronty”, a tory, profile i okucia na liście zakupowej. Każdą część zamów raz.',
      `Oznaczenia wypełnień w projekcie to ${fillings.join(', ')}.`,
      ...geminiMachiningNotices(doors.fronts),
      ...(hasFocusPockets
        ? [`Zlecenie frezowania i przypisane etykiety płyt Focus II C są w pliku ${FOCUS_II_POCKET_FILE}.`]
        : []),
    );
  } else lines.push('Projekt nie zawiera drzwi przesuwnych. Zamówienie drzwi przesuwnych jest zbędne.');
  if (design.interiors.some((i) => i.hinged?.length))
    lines.push(
      'Fronty uchylne znajdziesz w grupie „Fronty” w 01_hurtownia_plyt. Zawiasy, prowadniki i wybrane uchwyty są w 04_okucia. Porównaj stronę zawiasów, odsunięcie puszki i rozstaw otworów z kartą w 05_wiercenie. Puszki zlecone hurtowni są zaznaczone w zestawieniu obróbek.',
    );
  lines.push(
    '',
    '03_szklarz — szkło i lustra',
    glassCount
      ? `Plik lustra.csv obejmuje ${glassCount} tafli. Wykonawca otrzymuje wymiary gotowe i oznaczenia poszczególnych tafli, wykończenie krawędzi oraz wymagane zabezpieczenie. Potwierdź dostępność i parametry tafli przed zleceniem cięcia.`
      : 'Projekt nie wymaga szkła ani luster. Plik lustra.csv zawiera sam nagłówek.',
    '',
    '04_okucia — dostawca okuć',
    binaries.includes('hardwareXlsx')
      ? 'Pliki lista_okuc.xlsx i lista_okuc.csv podają te same ilości. Kolumna „Do zakupu” uwzględnia znane opakowania i długości handlowe.'
      : 'Brak pozycji okuć, elementów liniowych i obrzeży do zakupu.',
    '',
    '05_wiercenie — warsztat',
    'Karty wierceń pokazują operacje na poszczególnych stronach formatek. Uzgodnij z hurtownią, które otwory wykona jako usługę.',
    binaries.includes('drillingTemplatesPdf')
      ? 'Szablony 1:1 drukuj na A4 w skali 100% (rzeczywisty rozmiar). Wyłącz dopasowanie do strony. Zmierz kwadrat 50 × 50 mm oraz linijkę 100 mm przed użyciem szablonu.'
      : 'Projekt nie zawiera otworów do samodzielnego wiercenia. Szablony 1:1 są zbędne.',
    '',
    '06_montaz — montaż mebli',
    ...(binaries.includes('assemblyManualPdf')
      ? [
          'Plik instrukcja_montazu.pdf zawiera wykaz części i okuć oraz ilustrowane kroki dla mebli z projektu. Sprawdź wymiary, przygotuj narzędzia i porównaj etykiety z kartami wierceń.',
        ]
      : [
          'Paczka zawiera dokumenty produkcyjne bez instrukcji montażu. Powody pominięcia instrukcji:',
          ...assemblyLimitations(project, design.assemblyPlan),
        ]),
    '',
    '07_projekt — zapis konfiguracji',
    'Otwórz projekt.json w konfiguratorze, aby wrócić do edycji. Plik podglad.png przedstawia projekt z tej paczki.',
    '',
    'Pozycje katalogu do potwierdzenia przed zamówieniem',
    ...(unverified.length ? unverified : ['W użytych danych katalogowych nie oznaczono pozycji niezweryfikowanych.']),
  );
  if (warnings.size) lines.push('', 'Ostrzeżenia dotyczące projektu', ...[...warnings].map((text) => `- ${text}`));
  return `${lines.join('\r\n')}\r\n`;
}

/** Dane tekstowe i zestaw dokumentów potrzebnych w paczce. Jeden stan projektu dla wszystkich odbiorców. */
export function preparePackagePlan(input: PackageInput): PackagePlan & { boards: BoardOrders } {
  checkCompleteness(input);
  const { project, design, catalog, doors } = input;
  const glass = glazingOrder(doors);
  const boards = boardOrderRows(project, design, catalog);
  const textFiles = boardCsvFiles(input, boards);
  const focusPockets = focusPocketOrder(doors);
  if (focusPockets) textFiles[FOCUS_II_POCKET_FILE] = focusPockets;
  const binaries: PackageAsset[] = ['cutListXlsx', 'nestingPdf', 'labelsPdf', 'drillingCardsPdf', 'previewPng'];
  textFiles['03_szklarz/lustra.csv'] = glass.csv;
  if (doors.fronts.length) {
    binaries.push('doorOrderPdf', 'doorCutsXlsx');
    textFiles['02_drzwi_przesuwne/a_zamowienie_na_wymiar.csv'] = slidingDoorOrderCsv(doors);
  }
  const { hardware, linear, edgeBands } = design.bom;
  if (hardware.length || linear.length || edgeBands.length) {
    binaries.push('hardwareXlsx');
    textFiles['04_okucia/lista_okuc.csv'] = hardwareListCsv(design.bom, catalog);
  }
  if (design.panels.some(({ machining }) => machining.some(({ by }) => by === 'diy')))
    binaries.push('drillingTemplatesPdf');
  if (!assemblyLimitations(project, design.assemblyPlan).length) binaries.push('assemblyManualPdf');
  textFiles['07_projekt/projekt.json'] = `${JSON.stringify(encodeProjectFile(project, version), null, 2)}\n`;
  textFiles['00_PRZECZYTAJ_MNIE.txt'] = packageReadme(
    input,
    binaries,
    glass.count,
    boards.fronts.length > 0,
    focusPockets !== undefined,
  );
  return { textFiles, binaries, boards };
}
