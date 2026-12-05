import type { CutListCell } from '@/core/outputs/exporters/cutListTables';
import { encodeCsvRows } from '@/core/outputs/exporters/universalCsv';
import type { SlidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { doorLocation } from '@/core/outputs/slidingDoorTypes';
import { runExportWorker } from './exportWorkerClient';
import { safeText, type WorkbookSheet } from './xlsxCells';
import { writeWorkbookInWorker } from './xlsxWorkerClient';

type Row = readonly CutListCell[];

export interface OrderSection {
  title: string;
  headers: string[];
  rows: Row[];
}

export interface DoorOrderForm {
  project: string;
  sections: OrderSection[];
  warnings: readonly string[];
}

const yesNo = (value: boolean) => (value ? 'Tak' : 'Nie');

/** Jeden zestaw danych dla wykonawcy zamawianych drzwi w PDF i CSV. */
export function doorOrderForm(data: SlidingDoorDocuments): DoorOrderForm {
  const setRows: Row[] = [];
  const leafRows: Row[] = [];
  const detailedRows: Row[] = [];
  for (const front of data.fronts) {
    const ref = `${doorLocation(front)} / ${front.frontId}`;
    setRows.push([
      ref,
      front.systemName,
      front.openingWidth,
      front.openingHeight,
      front.leaves.length,
      front.softClose ? (front.softCloseName ?? 'Tak') : 'Nie',
    ]);
    for (const leaf of front.leaves) {
      const filling = leaf.fillings.length === 1 ? leaf.fillings[0] : undefined;
      const material = filling?.materialName ?? 'Do ustalenia';
      leafRows.push([
        ref,
        leaf.number,
        front.side ? (leaf.channel === 0 ? 'Wewnętrzny' : 'Zewnętrzny') : leaf.channel === 0 ? 'Tylny' : 'Przedni',
        leaf.width,
        leaf.height,
        leaf.fillings.length > 1
          ? `Podział na ${leaf.fillings.length} części`
          : filling?.grain
            ? `${material} (słoje wzdłuż wysokości)`
            : material,
        filling?.thickness ?? null,
      ]);
      if (leaf.fillings.length > 1 || filling?.kind === 'glass' || filling?.kind === 'mirror') {
        for (const [i, piece] of leaf.fillings.entries())
          detailedRows.push([ref, leaf.number, i + 1, piece.width, piece.height, piece.materialName, piece.thickness]);
      }
    }
  }
  return {
    project: data.projectName,
    sections: [
      {
        title: 'Zestawy drzwi',
        headers: [
          'Mebel / front',
          'System i uchwyt',
          'Szer. światła (mm)',
          'Wys. światła (mm)',
          'Liczba skrzydeł',
          'Domykacze',
        ],
        rows: setRows,
      },
      {
        title: 'Skrzydła',
        headers: [
          'Mebel / front',
          'Nr skrzydła',
          'Tor',
          'Szer. skrzydła (mm)',
          'Wys. skrzydła (mm)',
          'Wypełnienie',
          'Grubość (mm)',
        ],
        rows: leafRows,
      },
      ...(detailedRows.length
        ? [
            {
              title: 'Wypełnienia według położenia w skrzydle',
              headers: [
                'Mebel / front',
                'Skrzydło',
                'Nr od dołu',
                'Szer. cięcia (mm)',
                'Wys. cięcia (mm)',
                'Materiał',
                'Grubość (mm)',
              ],
              rows: detailedRows,
            },
          ]
        : []),
    ],
    warnings: data.orderWarnings,
  };
}

export function slidingDoorOrderCsv(data: SlidingDoorDocuments): string {
  const { project, sections, warnings } = doorOrderForm(data);
  const rows: Row[] = [['Zamówienie drzwi przesuwnych na wymiar'], ['Projekt', project]];
  for (const section of sections) rows.push([], [section.title], section.headers, ...section.rows);
  if (warnings.length) rows.push([], ['Do potwierdzenia'], ...warnings.map((text) => [text]));
  return encodeCsvRows(rows);
}

export function slidingDoorOrderPdf(data: SlidingDoorDocuments, date: Date): Promise<Uint8Array<ArrayBuffer>> {
  return runExportWorker((api) => api.createDoorOrderPdf(doorOrderForm(data), date));
}

/** Jedna pozycja na fizyczną taflę z jej etykietą i końcowymi wymiarami do cięcia. */
export function glazingOrder(data: SlidingDoorDocuments) {
  const rows: Row[] = [];
  for (const front of data.fronts) {
    for (const leaf of front.leaves) {
      for (const [index, pane] of leaf.fillings.entries()) {
        if (pane.kind === 'board') continue;
        rows.push([
          doorLocation(front),
          front.frontId,
          leaf.number,
          index + 1,
          pane.label,
          pane.kind === 'mirror' ? 'Lustro' : 'Szkło',
          pane.materialName,
          pane.width,
          pane.height,
          pane.thickness,
          1,
          pane.edgeFinish,
          pane.safety,
          pane.notes,
        ]);
      }
    }
  }
  const header = [
    'Moduł',
    'Front',
    'Skrzydło',
    'Nr od dołu',
    'Etykieta',
    'Rodzaj',
    'Materiał',
    'Szerokość (mm)',
    'Wysokość (mm)',
    'Grubość (mm)',
    'Ilość',
    'Krawędzie',
    'Zabezpieczenie',
    'Uwagi',
  ];
  return { count: rows.length, csv: encodeCsvRows([header, ...rows]) };
}

function sheet(name: string, widths: number[], header: string[], rows: Row[]): WorkbookSheet {
  return {
    sheet: name,
    orientation: 'landscape',
    stickyRowsCount: 1,
    columns: widths.map((width) => ({ width })),
    data: [
      header.map((value) => ({ value, fontWeight: 'bold' as const })),
      ...rows.map((row) =>
        row.map((value) => (typeof value === 'string' ? { value: safeText(value), wrap: true } : value)),
      ),
    ],
  };
}

export function slidingDoorCutSheets(data: SlidingDoorDocuments): WorkbookSheet[] {
  const cuts = data.cuts.map((cut) => [
    doorLocation(cut),
    cut.label,
    cut.itemId,
    cut.itemName,
    cut.kind === 'track' ? 'Tor' : 'Profil',
    cut.length,
    yesNo(cut.verified),
  ]);
  const fillings = data.fronts.flatMap((front) =>
    front.leaves.flatMap(({ number, fillings }) =>
      fillings.map((filling, index) => [
        doorLocation(front),
        number,
        filling.label,
        filling.materialId,
        filling.materialName,
        filling.width,
        filling.height,
        filling.thickness,
        filling.grain ? 'wzdłuż wysokości' : 'bez kierunku',
        yesNo(filling.verified),
        filling.notes || null,
        index + 1,
      ]),
    ),
  );
  const layout: Row[] = [];
  for (const [index, bar] of data.bars.entries()) {
    const stockName = bar.manufacturerCode ? `${bar.itemName} [${bar.manufacturerCode}]` : bar.itemName;
    for (const [step, cut] of bar.cuts.entries()) {
      const last = step === bar.cuts.length - 1;
      layout.push([
        index + 1,
        bar.itemId,
        stockName,
        bar.length,
        step + 1,
        cut.label,
        Number(cut.start.toFixed(8)),
        cut.length,
        last ? Number(bar.remainder.toFixed(8)) : null,
        last ? bar.sawCuts : null,
      ]);
    }
  }
  for (const cut of data.unplaced) {
    layout.push(['Nieumieszczony', cut.itemId, cut.itemName, null, null, cut.label, null, cut.length, null, null]);
  }
  return [
    sheet(
      'Profile i tory',
      [14, 24, 30, 45, 12, 24, 17],
      ['Mebel', 'Etykieta', 'ID katalogowe', 'Nazwa', 'Rodzaj', 'Długość cięcia (mm)', 'Zweryfikowano'],
      cuts,
    ),
    sheet(
      'Wypełnienia',
      [14, 14, 24, 30, 47, 21, 21, 16, 21, 17, 35, 16],
      [
        'Mebel',
        'Nr skrzydła',
        'Etykieta',
        'ID materiału',
        'Materiał',
        'Szer. cięcia (mm)',
        'Wys. cięcia (mm)',
        'Grubość (mm)',
        'Kierunek słojów',
        'Zweryfikowano',
        'Uwagi',
        'Nr od dołu',
      ],
      fillings,
    ),
    sheet(
      'Rozkrój 1D',
      [17, 30, 45, 25, 16, 24, 23, 24, 29, 24],
      [
        'Nr sztangi',
        'ID katalogowe',
        'Nazwa',
        'Długość handlowa (mm)',
        'Nr odcinka',
        'Etykieta',
        'Początek odcinka (mm)',
        'Długość cięcia (mm)',
        'Reszta sztangi (mm)',
        'Liczba cięć sztangi',
      ],
      layout,
    ),
    sheet(
      'Warunki',
      [28, 90],
      ['Parametr', 'Wartość'],
      [
        ['Projekt', data.projectName],
        ['Rzaz z profilu hurtowni (mm)', data.kerf],
        ['Pomiar', 'Pozycje liczone od fabrycznego końca sztangi, bez okrawania.'],
        [
          'Cięcie',
          'Plan uwzględnia rzaz po każdym skróceniu. Odcinek sięgający końca sztangi nie wymaga dodatkowego cięcia.',
        ],
        ...data.warnings.map((text) => ['Do potwierdzenia', text]),
      ],
    ),
  ];
}

export function slidingDoorCutWorkbook(data: SlidingDoorDocuments): Promise<Blob> {
  return writeWorkbookInWorker(slidingDoorCutSheets(data));
}
