import type { Column, Content, TableCell } from 'pdfmake/interfaces';
import { PANEL_EDGES } from '@/core/geometry/panelFrame';
import { decimalForCutList as mm } from '@/core/outputs/exporters/cutListTables';
import { describeGroove } from '@/core/outputs/grooves';
import type { DrillingCard, DrillingDocuments, DrillingFace, DrillingHole } from '@/drawings/drilling';
import { drillingFaceDiagram } from './drillingCardDiagram';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import { renderPdf } from './renderPdf';
import { A4_PT } from './units';

const INK = '#243941';
const SECONDARY = '#50656c';
const WIDTH = A4_PT.width - 72;

function faceView(
  card: DrillingCard,
  face: DrillingFace,
  width: number,
  height: number,
  overlay: readonly DrillingHole[] = [],
): Column {
  const isFace = face.face === 'A' || face.face === 'B';
  const drawingHeight = Math.min(height, Math.max(19, ((width - 54) * face.height) / face.width) + 46);
  return {
    width,
    stack: [
      {
        text: isFace
          ? `Widok od strony ${face.face}${face.face === 'B' ? ' · odwróć płytę' : ''}`
          : `Krawędź ${face.face}`,
        bold: true,
        fontSize: 10,
      },
      { svg: drillingFaceDiagram(card, face, width, drawingHeight, overlay), width },
      { text: face.instruction, fontSize: 8, color: SECONDARY },
    ],
  };
}

function views(card: DrillingCard): Content[] {
  const { faces } = card.pattern;
  const a = faces.find((f) => f.face === 'A');
  const b = faces.find((f) => f.face === 'B');
  if (!a || !b) throw new RangeError('Karta wymaga projekcji lica A i B.');
  const width = (WIDTH - 16) / 2;
  const result: Content[] = [];
  if (b.holes.length || card.grooves?.some((g) => g.face === 'B')) {
    result.push(
      { columns: [faceView(card, a, width, 134, b.holes), faceView(card, b, width, 134)], columnGap: 16 },
      {
        text: 'Przerywane okręgi na rzucie A pokazują otwory od strony B. Wierć je według widoku B.',
        fontSize: 8,
        color: SECONDARY,
        margin: [0, 3, 0, 2],
      },
    );
  } else {
    result.push(faceView(card, a, WIDTH, 150));
  }
  const edges = faces.filter((f) => f.face !== 'A' && f.face !== 'B' && f.holes.length);
  for (let i = 0; i < edges.length; i += 2) {
    result.push({
      columns: edges.slice(i, i + 2).map((edge) => faceView(card, edge, width, 70)),
      columnGap: 16,
      margin: [0, 10, 0, 0],
    });
  }
  return result;
}

/** Zestawia ciągłe numery w zakresy, zachowując kolejność otworów w fizycznym rzędzie. */
function numberList(numbers: readonly number[]) {
  const ranges: string[] = [];
  for (let i = 0; i < numbers.length; i++) {
    const first = numbers[i];
    if (first === undefined) continue;
    let last = first;
    while (numbers[i + 1] === last + 1) {
      i++;
      last++;
    }
    ranges.push(last === first ? String(first) : `${first}–${last}`);
  }
  return ranges.join(', ');
}

function operationRow(
  face: DrillingFace,
  hole: DrillingHole,
  series: DrillingFace['rows32'][number] | undefined,
): TableCell[] {
  const mark = series ? `R${hole.number}\n${numberList(series.numbers)}` : String(hole.number);
  const coord = (value: number) => mm(hole.by === 'diy' ? Math.round(value * 2) / 2 : value);
  const depth = hole.depth === 'through' ? 'na wylot' : `${mm(hole.depth)} mm`;
  const counterbore = hole.cb
    ? ` (${hole.cb.depth === undefined ? 'gł. według łba' : `gł. ${mm(hole.cb.depth)} mm`})`
    : '';
  const spacing = series
    ? ` · ${series.numbers.length} × co ${mm(series.pitch)} mm w osi ${series.axis.toUpperCase()}`
    : '';
  const description: Content[] = [
    { text: `${hole.purposeName} · ${hole.by === 'service' ? 'Hurtownia' : 'DIY'}`, bold: true },
    { text: `${hole.tool}${counterbore}${spacing}` },
  ];
  return [
    { text: mark, bold: true },
    face.face,
    `${coord(hole.u)} / ${coord(hole.v)}`,
    [hole.x, hole.y, hole.z].map(mm).join(' / '),
    `Ø${mm(hole.dia)}\n${depth}`,
    { stack: description },
  ];
}

function operations(card: DrillingCard): Content {
  const rows: TableCell[][] = [];
  for (const face of card.pattern.faces) {
    const seriesByNumber = new Map<number, DrillingFace['rows32'][number]>();
    for (const series of face.rows32) for (const number of series.numbers) seriesByNumber.set(number, series);
    for (const hole of face.holes) {
      const series = seriesByNumber.get(hole.number);
      if (!series || series.numbers[0] === hole.number) rows.push(operationRow(face, hole, series));
    }
  }
  if (!rows.length)
    return { text: 'Bez otworów. Ta formatka nie wymaga wiercenia.', margin: [0, 14, 0, 0], bold: true };
  const head = ['Nr', 'Strona', 'U / V', 'X / Y / Z', 'Ø / głęb.', 'Cel · wykonanie · narzędzie'];
  return {
    margin: [0, 10, 0, 0],
    fontSize: 8,
    layout: {
      hLineWidth: (i) => (i === 0 ? 0 : 0.5),
      hLineColor: () => '#9aa9aa',
      vLineWidth: () => 0,
      paddingTop: () => 1,
      paddingBottom: () => 1,
    },
    table: {
      widths: [41, 28, 58, 77, 43, '*'],
      headerRows: 2,
      dontBreakRows: true,
      keepWithHeaderRows: 1,
      body: [
        [{ text: `Tabela otworów · ${card.label} · mm`, colSpan: 6, bold: true, fontSize: 10 }, '', '', '', '', ''],
        head.map((text) => ({ text, bold: true, color: '#ffffff', fillColor: INK })),
        ...rows,
      ],
    },
  };
}

function cardContent(card: DrillingCard, index: number): Content[] {
  const { l, w, t } = card.pattern;
  const edges = PANEL_EDGES.filter((side) => card.edges[side]).map((side) => `${side} — ${card.edges[side]?.name}`);
  const hasHoles = card.pattern.faces.some((face) => face.holes.length);
  return [
    {
      text: 'KARTA WIERCEŃ',
      ...(index > 0 && { pageBreak: 'before' }),
      color: SECONDARY,
      bold: true,
      fontSize: 9,
    },
    { text: card.label, bold: true, fontSize: 23, margin: [0, 3, 0, 0] },
    { text: card.name, fontSize: 13, margin: [0, 1, 0, 3] },
    { text: card.reference, fontSize: 9, color: SECONDARY, margin: [0, 0, 0, 8] },
    { text: `${card.materialName}   ·   ${mm(l)} × ${mm(w)} × ${mm(t)} mm (L × W × T, wymiar gotowy)`, bold: true },
    { text: card.grain ? 'Słoje wzdłuż długości L (↔).' : 'Dekor bez kierunku słojów.', margin: [0, 3, 0, 0] },
    {
      text: edges.length ? `Oklejone krawędzie (gruba linia): ${edges.join('   ·   ')}` : 'Bez obrzeży.',
      margin: [0, 2, 0, 12],
    },
    ...(card.grooves ?? []).map(
      (g) =>
        ({
          text: `${describeGroove(g, l)}. Wykonanie: ${g.by === 'service' ? 'hurtownia' : 'warsztat'}.`,
          bold: true,
          margin: [0, 0, 0, 6],
        }) satisfies Content,
    ),
    ...views(card),
    ...(hasHoles
      ? [
          {
            text: 'Początek U/V jest w lewym dolnym narożniku każdego widoku. U rośnie w prawo, V w górę. Dla DIY podano je co 0,5 mm. W modelu X mierzy się od S1, Y od D1, Z od lica B. W rzędach R podano początek rzędu.',
            fontSize: 8,
            color: SECONDARY,
            margin: [0, 7, 0, 0],
          } satisfies Content,
        ]
      : []),
    operations(card),
  ];
}

/** Karty przedstawiają każdą fizyczną sztukę. Paginację tabel i powtórzenie nagłówka obsługuje pdfmake. */
export function createDrillingCardsPdf(fonts: PdfFontFiles, data: DrillingDocuments, creationDate: Date) {
  const content = data.cards.flatMap(cardContent);
  if (!content.length) content.push('Brak formatek w projekcie.');
  if (data.warnings.length)
    content.push({
      margin: [0, 16, 0, 0],
      layout: 'noBorders',
      table: {
        widths: ['*'],
        headerRows: 1,
        keepWithHeaderRows: 1,
        dontBreakRows: true,
        body: [
          [{ text: 'Do potwierdzenia przed wierceniem', bold: true, fontSize: 13 }],
          ...data.warnings.map((text) => [{ text, fontSize: 9 }]),
        ],
      },
    });
  return renderPdf(
    {
      pageSize: 'A4',
      pageMargins: [36, 35, 36, 39],
      defaultStyle: { font: PDF_FONT_FAMILY, fontSize: 10, color: INK },
      info: { title: 'Karty wierceń', creationDate },
      content,
      footer: (n, total) => ({
        columns: [
          { text: `Karty wierceń · ${data.projectName}` },
          { text: `${n} / ${total}`, width: 60, alignment: 'right' },
        ],
        fontSize: 8,
        color: SECONDARY,
        margin: [36, 8, 36, 0],
      }),
    },
    fonts,
  );
}
