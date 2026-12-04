/**
 * Spike #17: arkusz kalibracyjny generowany w Node tą samą funkcją co w workerze (czcionki czytane z dysku),
 * sprawdzany przez pdfjs-dist (build `legacy` dla Node): rozmiar strony, tekst z polskimi znakami, osadzona
 * czcionka Roboto, wymiary kwadratu 50 × 50 mm i linijki 100 mm z listy operatorów rysowania.
 *
 * Ręczny wydruk: `CALIBRATION_PDF_OUT=kalibracja.pdf pnpm vitest run src/export/pdf/calibrationSheet.test.ts`
 * zapisuje wygenerowany PDF; po wydruku w skali 100% bok kwadratu powinien mieć 50 mm.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { getDocument, OPS, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { pl } from '@/i18n/pl';
import {
  CALIBRATION_RULER_MM,
  CALIBRATION_RULER_STEP_MM,
  CALIBRATION_SQUARE_MM,
  createCalibrationSheetPdf,
  POLISH_PANGRAM,
} from './calibrationSheet';
import { PDF_FONT_URLS, type PdfFontFiles } from './fonts';
import { A4_PT, mmToPt } from './units';

/** Tolerancja wymiarów z kryteriów akceptacji #17. */
const TOLERANCE_PT = 0.01;
const CREATION_DATE = new Date(Date.UTC(2026, 11, 4, 12, 0, 0));

const fonts: PdfFontFiles = {
  regular: new Uint8Array(readFileSync(PDF_FONT_URLS.regular)),
  bold: new Uint8Array(readFileSync(PDF_FONT_URLS.bold)),
};

type Matrix = readonly [number, number, number, number, number, number];
type Point = readonly [number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** Kody segmentów w danych `constructPath` (pdf.js, `DrawOPS` w src/shared/util.js — nieeksportowane). */
const DRAW_OPS = { moveTo: 0, lineTo: 1, curveTo: 2, quadraticCurveTo: 3, closePath: 4 } as const;

/** Operator PDF `cm`: nowa macierz = `m` × CTM (najpierw `m`, potem bieżące przekształcenie). */
function concat(ctm: Matrix, m: Matrix): Matrix {
  return [
    ctm[0] * m[0] + ctm[2] * m[1],
    ctm[1] * m[0] + ctm[3] * m[1],
    ctm[0] * m[2] + ctm[2] * m[3],
    ctm[1] * m[2] + ctm[3] * m[3],
    ctm[0] * m[4] + ctm[2] * m[5] + ctm[4],
    ctm[1] * m[4] + ctm[3] * m[5] + ctm[5],
  ];
}

function apply(m: Matrix, x: number, y: number): Point {
  return [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]];
}

function isMatrix(value: unknown): value is Matrix {
  return Array.isArray(value) && value.length === 6 && value.every((v) => typeof v === 'number');
}

/** Punkty końcowe segmentów ścieżki w układzie strony (punkty kontrolne krzywych pomijamy). */
function decodePath(data: Float32Array, ctm: Matrix): Point[] {
  const at = (i: number): number => {
    const value = data[i];
    if (value === undefined) throw new Error(`Ścieżka pdf.js urywa się na indeksie ${i}`);
    return value;
  };
  const points: Point[] = [];
  let i = 0;
  while (i < data.length) {
    const op = at(i++);
    if (op === DRAW_OPS.moveTo || op === DRAW_OPS.lineTo) {
      points.push(apply(ctm, at(i), at(i + 1)));
      i += 2;
    } else if (op === DRAW_OPS.curveTo) {
      points.push(apply(ctm, at(i + 4), at(i + 5)));
      i += 6;
    } else if (op === DRAW_OPS.quadraticCurveTo) {
      points.push(apply(ctm, at(i + 2), at(i + 3)));
      i += 4;
    } else if (op !== DRAW_OPS.closePath) {
      throw new Error(`Nieznany kod segmentu ścieżki pdf.js: ${op}`);
    }
  }
  return points;
}

/** Czcionka użyta przez operatory tekstu (pdf.js 6 nie przekazuje jej nazwy — tylko flagi). */
interface UsedFont {
  readonly id: string;
  /** `false` — program czcionki jest osadzony w PDF i pdf.js go użył (bez zamiennika). */
  readonly missingFile: boolean | undefined;
}

interface PageGraphics {
  /** Ścieżki wektorowe (punkty w pt, układ strony). */
  readonly paths: Point[][];
  readonly fonts: UsedFont[];
  readonly imageCount: number;
}

/** Przechodzi listę operatorów strony, śledząc macierz przekształcenia (save/restore/cm). */
async function readGraphics(page: PDFPageProxy): Promise<PageGraphics> {
  const { fnArray, argsArray } = await page.getOperatorList();
  const paths: Point[][] = [];
  const fontIds = new Set<string>();
  let imageCount = 0;
  let ctm: Matrix = IDENTITY;
  const stack: Matrix[] = [];

  fnArray.forEach((fn, index) => {
    const args: unknown = argsArray[index];
    switch (fn) {
      case OPS.save:
        stack.push(ctm);
        break;
      case OPS.restore:
        ctm = stack.pop() ?? IDENTITY;
        break;
      case OPS.transform:
        if (!isMatrix(args)) throw new Error('Nieoczekiwane argumenty operatora transform');
        ctm = concat(ctm, args);
        break;
      case OPS.constructPath: {
        // pdf.js 6: [operator malowania, [dane ścieżki], [minX, minY, maxX, maxY]]
        const [, [data] = []] = args as [number, (Float32Array | null)[]?];
        if (data) paths.push(decodePath(data, ctm));
        break;
      }
      case OPS.setFont: {
        const [fontId] = args as [string];
        fontIds.add(fontId);
        break;
      }
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject:
      case OPS.paintImageMaskXObject:
        imageCount++;
        break;
    }
  });

  const fonts = [...fontIds].map((id): UsedFont => {
    const font = page.commonObjs.get(id) as { missingFile?: boolean };
    return { id, missingFile: font.missingFile };
  });
  return { paths, fonts, imageCount };
}

/** Nazwy `/BaseFont` ze słowników czcionek (pdfkit zapisuje je bez kompresji, np. `BZZZZZ+Roboto-Bold`). */
function baseFontNames(pdf: Uint8Array): string[] {
  const source = new TextDecoder('latin1').decode(pdf);
  return [...source.matchAll(/\/BaseFont\s*\/([^\s/<>[\]()]+)/g)].map((match) => match[1] ?? '');
}

/** Spacja niełamiąca (U+00A0) — `formatMm` oddziela nią liczbę od jednostki. */
const NBSP = String.fromCharCode(0xa0);

/** pdf.js zwraca spację niełamiącą jako zwykłą spację. */
function normalizeSpaces(value: string): string {
  return value.replaceAll(NBSP, ' ');
}

function bounds(points: readonly Point[]) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

function near(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) <= TOLERANCE_PT;
}

describe('arkusz kalibracyjny PDF (pdfmake, Roboto, skala 1:1)', () => {
  let pdf: Uint8Array;
  let page: PDFPageProxy;
  let numPages: number;
  let text: string;
  let graphics: PageGraphics;

  beforeAll(async () => {
    pdf = await createCalibrationSheetPdf(fonts, { creationDate: CREATION_DATE });
    const out = process.env.CALIBRATION_PDF_OUT;
    if (out) writeFileSync(out, pdf);

    // pdf.js może przejąć (odłączyć) przekazany bufor — dajemy mu kopię.
    const document = await getDocument({
      data: pdf.slice(),
      disableFontFace: true,
      useSystemFonts: false,
      verbosity: 0,
    }).promise;
    numPages = document.numPages;
    page = await document.getPage(1);
    const content = await page.getTextContent();
    text = content.items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join('');
    graphics = await readGraphics(page);
  });

  it('ma jedną stronę A4 595,28 × 841,89 pt', () => {
    expect(numPages).toBe(1);
    const [x0, y0, x1, y1] = page.view;
    expect([x0, y0]).toEqual([0, 0]);
    expect(x1).toBeCloseTo(A4_PT.width, 2);
    expect(y1).toBeCloseTo(A4_PT.height, 2);
  });

  it('zawiera tekst „Zażółć gęślą jaźń” z poprawnymi polskimi znakami (małe i wielkie litery)', () => {
    expect(text).toContain(POLISH_PANGRAM);
    expect(text).toContain('ZAŻÓŁĆ GĘŚLĄ JAŹŃ');
    expect(text).toContain(normalizeSpaces(pl.pdf.calibration.squareCheck(CALIBRATION_SQUARE_MM)));
  });

  it('osadza podzbiory Roboto Regular i Bold — bez czcionek standardowych i zamienników', () => {
    const names = baseFontNames(pdf);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(name).toMatch(/^[A-Z]{6}\+Roboto-(?:Regular|Bold)$/);
    expect(new Set(names.map((name) => name.slice(7)))).toEqual(new Set(['Roboto-Regular', 'Roboto-Bold']));

    expect(graphics.fonts).toHaveLength(2);
    for (const font of graphics.fonts) expect(font.missingFile).toBe(false);
  });

  it('rysuje kwadrat kalibracyjny 50 × 50 mm = 141,73 pt (±0,01 pt) wektorowo', () => {
    const side = mmToPt(CALIBRATION_SQUARE_MM);
    const squares = graphics.paths
      .filter((points) => points.length >= 4)
      .map(bounds)
      .filter((box) => near(box.width, side) && near(box.height, side));
    expect(squares).toHaveLength(1);
    expect(side).toBeCloseTo(141.73, 2);
    expect(graphics.imageCount).toBe(0);
  });

  it('rysuje linijkę 100 mm z podziałką co 10 mm (±0,01 pt)', () => {
    const segments = graphics.paths.filter((points) => points.length === 2).map(bounds);
    const length = mmToPt(CALIBRATION_RULER_MM);
    const baseline = segments.find((box) => near(box.width, length) && box.height < TOLERANCE_PT);
    expect(baseline).toBeDefined();
    if (!baseline) return;

    const ticks = segments
      .filter((box) => box.width < TOLERANCE_PT && box.height > 1)
      .filter((box) => box.minX >= baseline.minX - TOLERANCE_PT && box.minX <= baseline.minX + length + TOLERANCE_PT)
      .filter((box) => near(box.minY, baseline.minY) || near(box.minY + box.height, baseline.minY))
      .map((box) => box.minX)
      .sort((a, b) => a - b);

    expect(ticks).toHaveLength(CALIBRATION_RULER_MM / CALIBRATION_RULER_STEP_MM + 1);
    ticks.forEach((x, i) => {
      expect(Math.abs(x - baseline.minX - mmToPt(i * CALIBRATION_RULER_STEP_MM))).toBeLessThanOrEqual(TOLERANCE_PT);
    });
  });

  it('daje identyczne bajty przy tej samej dacie utworzenia (powtarzalny wynik)', async () => {
    const again = await createCalibrationSheetPdf(fonts, { creationDate: CREATION_DATE });
    expect(Buffer.from(again).equals(Buffer.from(pdf))).toBe(true);
  });
});
