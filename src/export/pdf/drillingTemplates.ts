import type { CanvasLine, Content } from 'pdfmake/interfaces';
import type { DrillingDocuments, DrillingFace, DrillingPattern } from '@/drawings/drilling';
import { type TemplateTile, templateTiles } from '@/drawings/templateTiles';
import { formatNumber } from '@/i18n/pl';
import { CALIBRATION_RULER_MM, CALIBRATION_RULER_STEP_MM, CALIBRATION_SQUARE_MM } from './calibrationSheet';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import { renderPdf } from './renderPdf';
import { mmToPt } from './units';

const LEFT = 15;
const TOP = 46;
const title = 'Szablony wiercenia 1:1';

function at(x: number, y: number) {
  return { x: mmToPt(x), y: mmToPt(y) };
}

function label(x: number, y: number, text: string, fontSize = 9, bold = false): Content {
  return { text, fontSize, bold, absolutePosition: at(x, y) };
}

/** Ten sam wzorzec pomiarowy trafia także na kolejne strony indeksu, jeśli lista formatek jest długa. */
function calibration(page: number): Content[] {
  const line = (x1: number, y1: number, x2: number, y2: number): CanvasLine => ({
    type: 'line',
    x1: mmToPt(x1),
    y1: mmToPt(y1),
    x2: mmToPt(x2),
    y2: mmToPt(y2),
    lineWidth: 0.6,
  });
  const ticks = [];
  for (let x = 0; x <= CALIBRATION_RULER_MM; x += CALIBRATION_RULER_STEP_MM)
    ticks.push(line(85 + x, 270, 85 + x, x % 50 === 0 ? 276 : 274));
  return [
    {
      absolutePosition: at(0, 0),
      canvas: [
        {
          type: 'rect',
          x: mmToPt(LEFT),
          y: mmToPt(237),
          w: mmToPt(CALIBRATION_SQUARE_MM),
          h: mmToPt(CALIBRATION_SQUARE_MM),
          lineWidth: 0.6,
        },
        line(85, 270, 85 + CALIBRATION_RULER_MM, 270),
        ...ticks,
      ],
    },
    label(23, 259, '50 × 50 mm', 14, true),
    label(85, 238, 'Drukuj 100% / rzeczywisty rozmiar', 13, true),
    label(85, 249, 'Wyłącz dopasowanie do strony. Zmierz oba boki\nkwadratu i pełną długość podziałki.'),
    label(84, 278, '0', 8),
    label(133, 278, '50', 8),
    label(181, 278, '100 mm', 8),
    label(190, 285, String(page), 7),
  ];
}

function tileGraphics(face: DrillingFace, tile: TemplateTile): Content[] {
  const { width, height } = tile;
  const x = (u: number) => u - tile.u;
  const y = (v: number) => tile.v + height - v;
  const line = (x1: number, y1: number, x2: number, y2: number, strokeWidth: number, extra = '') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${strokeWidth}" ${extra}/>`;
  const circle = (cx: number, cy: number, r: number, attrs: string) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" ${attrs}/>`;
  const edge = (x1: number, y1: number, x2: number, y2: number, real: boolean) =>
    line(x1, y1, x2, y2, real ? 1 : 0.3, real ? '' : 'stroke="#555" stroke-dasharray="2 1"');
  const shapes = [
    edge(0, 0, 0, height, tile.u === 0),
    edge(0, height, width, height, tile.v === 0),
    edge(width, 0, width, height, tile.u + width === face.width),
    edge(0, 0, width, 0, tile.v + height === face.height),
  ];
  // Numery i opisy pozostają tekstem PDF. Ogranicznik SVG obcina koła i celowniki na styku sąsiednich pól.
  const numbers: Content[] = [];
  for (const hole of tile.holes) {
    const cx = x(hole.u);
    const cy = y(hole.v);
    const r = hole.dia / 2;
    const cross = r + 1.5;
    shapes.push(
      circle(cx, cy, r, 'fill="none" stroke-width="0.22"'),
      line(cx - cross, cy, cx + cross, cy, 0.14),
      line(cx, cy - cross, cx, cy + cross, 0.14),
      circle(cx, cy, 0.5, 'stroke="none" fill="#000"'),
    );
    if (cx >= 0 && cy >= 0 && cx <= width && cy <= height) {
      const numX = cx + r + 13 < width ? cx + r + 2 : Math.max(0, cx - r - 9);
      numbers.push(
        label(LEFT + numX, TOP + Math.max(0.5, Math.min(height - 3.5, cy - 3.5)), `#${hole.number}`, 7, true),
      );
    }
  }
  for (const mark of tile.marks) {
    const cx = x(mark.u);
    const cy = y(mark.v);
    shapes.push(line(cx - 2, cy - 2, cx + 2, cy + 2, 0.25), line(cx - 2, cy + 2, cx + 2, cy - 2, 0.25));
  }
  // svg-to-pdfkit przyjmuje punkty CSS. Jawny viewBox i rozmiar w pt mapują jednostkę rysunku na 1 mm.
  return [
    {
      absolutePosition: at(LEFT, TOP),
      width: mmToPt(width),
      height: mmToPt(height),
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><clipPath id="field"><rect width="${width}" height="${height}"/></clipPath></defs><g clip-path="url(#field)" stroke="#000">${shapes.join('')}</g></svg>`,
    },
    ...numbers,
  ];
}

function templatePage(pattern: DrillingPattern, face: DrillingFace, tile: TemplateTile, warnings: boolean): Content[] {
  const n = (value: number) => formatNumber(value, 3);
  const code = `${pattern.id}/${face.face}/${tile.col + 1}.${tile.row + 1}`;
  const edges = [
    tile.u === 0 && `lewa – ${face.left}`,
    tile.v === 0 && `dolna – ${face.bottom}`,
    tile.u + tile.width === face.width && `prawa – ${face.right}`,
    tile.v + tile.height === face.height && `górna – ${face.top}`,
  ].filter(Boolean);
  const labels = pattern.labels.join(', ');
  const parts = labels.length <= 64 ? labels : `lista formatek dla ${pattern.id} w indeksie`;
  return [
    { text: ' ', fontSize: 1, pageBreak: 'before' },
    label(LEFT, 10, `Szablon ${code}`, 16, true),
    label(LEFT, 18, `Użyj dla: ${parts}`, 9, true),
    label(LEFT, 23, face.instruction),
    label(
      LEFT,
      29,
      `Lewy dolny narożnik ramki: ${n(tile.u)} mm w prawo od ${face.left}, ${n(tile.v)} mm w górę od ${face.bottom}.`,
      10,
      true,
    ),
    label(
      LEFT,
      36,
      edges.length
        ? `Grube linie przyłóż do krawędzi: ${edges.join(', ')}.`
        : 'Odmierz narożnik od obu krawędzi i ustaw ramkę równolegle do nich.',
    ),
    ...tileGraphics(face, tile),
    label(
      LEFT,
      227,
      warnings
        ? 'Przed wierceniem potwierdź dane okuć i materiału wskazane w indeksie.'
        : 'Numery otworów, średnice i głębokości znajdziesz na karcie wierceń.',
      8,
    ),
  ];
}

export function createDrillingTemplatesPdf(fonts: PdfFontFiles, data: DrillingDocuments, creationDate: Date) {
  const content: Content[] = [
    { text: title, fontSize: 21, bold: true },
    { text: data.projectName, fontSize: 13, margin: [0, 3, 0, 12] },
    { text: 'Przygotowanie i pasowanie', fontSize: 13, bold: true },
    {
      ol: [
        'Wydrukuj A4 jednostronnie i sprawdź oba wzorce skali na każdej używanej stronie.',
        'Odszukaj kod formatki w indeksie i ustaw ją zgodnie z opisem na kaflu. Lewy dolny narożnik ramki odmierz od podanych krawędzi. Gruba linia pokrywa się z rzeczywistą krawędzią formatki.',
        'Przytnij papier do ramki. Sąsiednie kafle tej samej strony nałóż z zakładką 10 mm, zgraj obie pary krzyżyków × i sklej. Pierwsza liczba kafla to kolumna od lewej, druga to rząd od dołu. Oddzielne strefy odmierz osobno.',
        'Punktakiem zaznacz środek czarnej kropki Ø1 mm. Okrąg pokazuje średnicę wiercenia. Dobierz wiertło, głębokość i pogłębienie według numeru na karcie. Szablony obejmują otwory do wykonania samodzielnie.',
      ],
      margin: [0, 5, 0, 8],
    },
  ];
  if (data.warnings.length)
    content.push(
      { text: 'Do potwierdzenia przed wierceniem', bold: true, fontSize: 12 },
      { ul: data.warnings, margin: [0, 4, 0, 8] },
    );
  content.push({ text: 'Indeks wzorów', bold: true, fontSize: 12, margin: [0, 5, 0, 2] });
  const pages: Content[] = [];
  for (const pattern of data.patterns) {
    let count = 0;
    for (const face of pattern.faces) {
      for (const tile of templateTiles(face)) {
        pages.push(...templatePage(pattern, face, tile, !!data.warnings.length));
        count++;
      }
    }
    if (count)
      content.push({
        text: `${pattern.id}  ·  ${pattern.labels.join(', ')}  ·  liczba kafli: ${count}`,
        margin: [0, 2, 0, 0],
      });
  }
  if (!pages.length) content.push('Brak otworów do samodzielnego wiercenia.');
  return renderPdf(
    {
      pageSize: 'A4',
      pageMargins: [mmToPt(LEFT), mmToPt(12), mmToPt(LEFT), mmToPt(62)],
      defaultStyle: { font: PDF_FONT_FAMILY, fontSize: 10 },
      info: { title, creationDate },
      background: (page) => calibration(page),
      content: [...content, ...pages],
    },
    fonts,
  );
}
