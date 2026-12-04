/**
 * Arkusz kalibracyjny A4 (spike #17): polskie znaki w Roboto i skala 1:1 wydruku.
 *
 * Tekst „Zażółć gęślą jaźń”, kwadrat 50 × 50 mm i linijka 100 mm z podziałką co 10 mm — wszystko wektorowo.
 * Ten sam blok kontrolny trafi na każdą stronę szablonów wiercenia 1:1 (plan, „Szablony wiercenia 1:1”).
 * Pozycje podajemy w mm od lewego górnego rogu strony i przeliczamy na punkty przez `mmToPt`.
 */
import type { CanvasLine, Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { formatNumber, pl } from '@/i18n/pl';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import { renderPdf } from './renderPdf';
import { mmToPt } from './units';

/** Tekst próbny z wszystkimi polskimi literami diakrytycznymi. */
export const POLISH_PANGRAM = 'Zażółć gęślą jaźń';

/** Bok kwadratu kalibracyjnego. */
export const CALIBRATION_SQUARE_MM = 50;

/** Długość linijki kontrolnej. */
export const CALIBRATION_RULER_MM = 100;

/** Odstęp kresek podziałki linijki. */
export const CALIBRATION_RULER_STEP_MM = 10;

export interface CalibrationSheetOptions {
  /** Data utworzenia w metadanych PDF — wstrzykiwana, żeby wynik był powtarzalny (bez zegara w generatorze). */
  readonly creationDate: Date;
}

/** Margines strony i lewa krawędź bloku kontrolnego. */
const MARGIN_MM = 20;
/** Górna krawędź kwadratu kalibracyjnego. */
const SQUARE_TOP_MM = 70;
/** Oś linijki (linia bazowa). */
const RULER_TOP_MM = 150;
/** Kreski podziałki: zwykłe i główne (0, 50, 100 mm). */
const TICK_MM = 4;
const MAJOR_TICK_MM = 6;
const MAJOR_TICK_EVERY_MM = 50;

const LINE_WIDTH_PT = 0.5;
const INK = '#000000';
const SQUARE_FILL = '#e6e6e6';

function rulerLine(x1Mm: number, y1Mm: number, x2Mm: number, y2Mm: number): CanvasLine {
  return {
    type: 'line',
    x1: mmToPt(x1Mm),
    y1: mmToPt(y1Mm),
    x2: mmToPt(x2Mm),
    y2: mmToPt(y2Mm),
    lineWidth: LINE_WIDTH_PT,
    lineColor: INK,
  };
}

/** Blok kontrolny skali: kwadrat 50 × 50 mm z podpisem i linijka 100 mm z podziałką co 10 mm. */
function calibrationBlock(): Content[] {
  const t = pl.pdf.calibration;
  const side = mmToPt(CALIBRATION_SQUARE_MM);
  const ticksMm = Array.from(
    { length: CALIBRATION_RULER_MM / CALIBRATION_RULER_STEP_MM + 1 },
    (_, i) => i * CALIBRATION_RULER_STEP_MM,
  );
  const squareLabelFontSize = 10;

  return [
    {
      absolutePosition: { x: mmToPt(MARGIN_MM), y: mmToPt(SQUARE_TOP_MM) },
      canvas: [
        {
          type: 'rect',
          x: 0,
          y: 0,
          w: side,
          h: side,
          color: SQUARE_FILL,
          lineColor: INK,
          lineWidth: LINE_WIDTH_PT,
        },
      ],
    },
    {
      // Podpis na środku kwadratu: kolumna o szerokości boku wyśrodkowuje tekst.
      absolutePosition: {
        x: mmToPt(MARGIN_MM),
        y: mmToPt(SQUARE_TOP_MM + CALIBRATION_SQUARE_MM / 2) - (squareLabelFontSize * 1.2) / 2,
      },
      columns: [
        {
          width: side,
          text: t.squareLabel(CALIBRATION_SQUARE_MM),
          alignment: 'center',
          fontSize: squareLabelFontSize,
        },
      ],
    },
    {
      absolutePosition: { x: mmToPt(MARGIN_MM), y: mmToPt(SQUARE_TOP_MM + CALIBRATION_SQUARE_MM + 4) },
      text: t.squareCheck(CALIBRATION_SQUARE_MM),
      bold: true,
      fontSize: 11,
    },
    {
      absolutePosition: { x: mmToPt(MARGIN_MM), y: mmToPt(RULER_TOP_MM) },
      canvas: [
        rulerLine(0, 0, CALIBRATION_RULER_MM, 0),
        ...ticksMm.map((mm) => rulerLine(mm, 0, mm, mm % MAJOR_TICK_EVERY_MM === 0 ? MAJOR_TICK_MM : TICK_MM)),
      ],
    },
    {
      // Opisy podziałki: kolumny szerokości jednego kroku wyśrodkowane na kreskach.
      absolutePosition: {
        x: mmToPt(MARGIN_MM - CALIBRATION_RULER_STEP_MM / 2),
        y: mmToPt(RULER_TOP_MM + MAJOR_TICK_MM + 1),
      },
      columnGap: 0,
      columns: ticksMm.map((mm) => ({
        width: mmToPt(CALIBRATION_RULER_STEP_MM),
        text: formatNumber(mm),
        alignment: 'center' as const,
        fontSize: 8,
      })),
    },
    {
      absolutePosition: { x: mmToPt(MARGIN_MM), y: mmToPt(RULER_TOP_MM + MAJOR_TICK_MM + 7) },
      text: t.rulerCaption(CALIBRATION_RULER_MM, CALIBRATION_RULER_STEP_MM),
    },
  ];
}

/** Definicja dokumentu pdfmake: jedna strona A4 w pionie. */
export function calibrationSheetDefinition(options: CalibrationSheetOptions): TDocumentDefinitions {
  const t = pl.pdf.calibration;
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: mmToPt(MARGIN_MM),
    info: { title: t.title, creator: pl.app.title, creationDate: options.creationDate },
    defaultStyle: { font: PDF_FONT_FAMILY, fontSize: 10 },
    content: [
      { text: t.title, bold: true, fontSize: 16 },
      { text: POLISH_PANGRAM, fontSize: 14, margin: [0, 6, 0, 0] },
      { text: POLISH_PANGRAM.toLocaleUpperCase('pl-PL'), bold: true, fontSize: 14 },
      { text: t.printHint, margin: [0, 8, 0, 0] },
      ...calibrationBlock(),
    ],
  };
}

/** Generuje arkusz kalibracyjny jako PDF (ta sama funkcja w workerze i w testach w Node). */
export function createCalibrationSheetPdf(
  fonts: PdfFontFiles,
  options: CalibrationSheetOptions,
): Promise<Uint8Array<ArrayBuffer>> {
  return renderPdf(calibrationSheetDefinition(options), fonts);
}
