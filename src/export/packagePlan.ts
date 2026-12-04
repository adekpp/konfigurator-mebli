import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import { encodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import type { CutListCell } from '@/core/outputs/exporters/cutListTables';
import { hardwareListCsv } from '@/core/outputs/exporters/hardwareList';
import { encodeCsvRows, universalCsv } from '@/core/outputs/exporters/universalCsv';
import type { SlidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { formatBuildDiagnostic } from '@/i18n/pl';
import type { MaterialLayout } from '@/nesting/materials';
import { version } from '../../package.json';
import { assemblyLimitations } from './assemblyAvailability';
import type { PackageAsset, PackagePlan } from './packageManifest';
import { slidingDoorOrderCsv } from './slidingDoorFiles';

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

function boardCsvFiles({ design, catalog, project, exportedAt }: PackageInput): Record<string, string> {
  const files: Record<string, string> = {};
  const groups = Map.groupBy(design.cutList, (row) => JSON.stringify([row.boardId, row.tNom]));
  for (const rows of groups.values()) {
    const first = rows[0];
    if (!first) continue;
    const board = catalog.board(first.boardId);
    const decor = filenamePart(board?.decorCode ?? board?.decor ?? first.boardId) || 'material';
    const base = `01_hurtownia_plyt/formatki_${decor}_${filenamePart(String(first.tNom))}`;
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
  return files;
}

/** Do szklarza trafia wybrany rodzaj wypełnienia z wymiarami obliczonymi dla tej konkretnej tafli. */
function glazingRows(project: Project, doors: SlidingDoorDocuments): CutListCell[][] {
  const rows: CutListCell[][] = [];
  const orders = new Map(doors.fronts.map((order) => [order.frontId, order]));
  for (const unit of project.units) {
    for (const front of unit.fronts) {
      if (front.kind !== 'sliding') continue;
      const order = orders.get(front.id);
      if (!order) throw new RangeError(`Brak danych drzwi ${unit.code}.`);
      for (const leaf of order.leaves) {
        const fillings = front.leaves[leaf.number - 1]?.fillings ?? [];
        for (const filling of fillings) {
          if (filling.kind === 'board') continue;
          const pane = leaf.filling;
          // DTO drzwi odwzorowuje obecnie jedno obliczone wypełnienie na skrzydło.
          if (!pane || fillings.length !== 1 || (filling.materialId && filling.materialId !== pane.materialId)) {
            throw new RangeError(`Brak wymiarów tafli dla szklarza w ${unit.code}, skrzydło ${leaf.number}.`);
          }
          rows.push([
            unit.code,
            leaf.number,
            pane.label,
            filling.kind === 'mirror' ? 'Lustro' : 'Szkło',
            pane.materialName,
            pane.width,
            pane.height,
            pane.thickness,
            1,
            pane.notes,
          ]);
        }
      }
    }
  }
  return rows;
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

function packageReadme(input: PackageInput, binaries: readonly PackageAsset[], glassCount: number): string {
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
    '01_hurtownia_plyt — hurtownia płyt',
    'Przekaż formatki.xlsx lub pliki CSV dla poszczególnych materiałów i grubości. Oba formaty opisują te same sztuki.',
    `Wymiary podano w mm dla profilu „${project.cuttingService.name}”. Długość biegnie wzdłuż słojów. Wymiary gotowe uwzględniają obrzeża.`,
    'Plik rozkroj_podglad.pdf pokazuje orientacyjne rozmieszczenie na arkuszach. Hurtownia ustala ostateczny rozkrój. Etykiety z pliku etykiety.pdf przypisz do wyciętych formatek według ich oznaczeń.',
    '',
    '02_drzwi_przesuwne — drzwi',
  ];
  if (doors.fronts.length) {
    const fillings = doors.fronts.flatMap((front) =>
      front.leaves.flatMap(({ filling }) => (filling ? [filling.label] : [])),
    );
    lines.push(
      'Wybierz sposób wykonania drzwi. Przy zamówieniu gotowych skrzydeł przekaż wykonawcy a_zamowienie_na_wymiar.pdf lub odpowiadający mu CSV. Uzgodnij, kto dostarcza wypełnienia, tory i okucia.',
      'Przy samodzielnym wykonaniu skorzystaj z b_profile_tory_wypelnienia.xlsx. Wypełnienia płytowe są także na liście formatek, a profile, tory i okucia na liście zakupowej. Każdy element zamów tylko raz.',
      `Oznaczenia wypełnień w tym projekcie: ${fillings.join(', ')}.`,
    );
  } else lines.push('Projekt nie zawiera drzwi przesuwnych. Zamówienie drzwi jest zbędne.');
  lines.push(
    '',
    '03_szklarz — szkło i lustra',
    glassCount
      ? `Plik lustra.csv obejmuje ${glassCount} tafli. Uzgodnij ze szklarzem wykończenie krawędzi oraz zabezpieczenie luster.`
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
export function preparePackagePlan(input: PackageInput): PackagePlan {
  checkCompleteness(input);
  const { project, design, catalog, doors } = input;
  const glass = glazingRows(project, doors);
  const textFiles = boardCsvFiles(input);
  const binaries: PackageAsset[] = ['cutListXlsx', 'nestingPdf', 'labelsPdf', 'drillingCardsPdf', 'previewPng'];
  textFiles['03_szklarz/lustra.csv'] = encodeCsvRows([
    [
      'Moduł',
      'Skrzydło',
      'Etykieta',
      'Rodzaj',
      'Materiał',
      'Szerokość (mm)',
      'Wysokość (mm)',
      'Grubość (mm)',
      'Ilość',
      'Uwagi',
    ],
    ...glass,
  ]);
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
  textFiles['00_PRZECZYTAJ_MNIE.txt'] = packageReadme(input, binaries, glass.length);
  return { textFiles, binaries };
}
