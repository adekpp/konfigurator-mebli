import { readFileSync } from 'node:fs';
import { getDocument, OPS, type PDFPageProxy, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import type { Hole } from '@/core/engine/types';
import { drillingDocuments } from '@/drawings/drilling';
import { drillingFaces } from '@/drawings/drillingFaces';
import { templateTiles } from '@/drawings/templateTiles';
import { presets } from '@/state/presets';
import { createDrillingTemplatesPdf } from './drillingTemplates';
import { PDF_FONT_URLS } from './fonts';
import { A4_PT, mmToPt } from './units';

const fonts = { regular: readFileSync(PDF_FONT_URLS.regular), bold: readFileSync(PDF_FONT_URLS.bold) };
const date = new Date('2026-12-04T00:00:00Z');

async function text(page: PDFPageProxy) {
  return (await page.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' ');
}

/** Obwiednie pomalowanych ścieżek z końcowego PDF, we współrzędnych papieru w mm od lewego górnego rogu. */
async function paths(page: PDFPageProxy) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const stack: number[][] = [];
  let matrix = [1, 0, 0, 1, 0, 0];
  const boxes: number[][] = [];
  fnArray.forEach((op, i) => {
    const args = argsArray[i];
    if (op === OPS.save || op === OPS.paintFormXObjectBegin) stack.push(matrix);
    if (op === OPS.restore || op === OPS.paintFormXObjectEnd) matrix = stack.pop() ?? matrix;
    if (op === OPS.transform) matrix = Util.transform(matrix, args);
    if (op === OPS.paintFormXObjectBegin && args[0]) matrix = Util.transform(matrix, args[0]);
    if (op === OPS.constructPath && args[2]) {
      const [x0, y0, x1, y1] = args[2];
      const convert = (x: number, y: number) => {
        const point: [number, number] = [x, y];
        Util.applyTransform(point, matrix);
        const [px, py] = point;
        return [px / mmToPt(1), (A4_PT.height - py) / mmToPt(1)];
      };
      const [ax, ay] = convert(x0, y0) as [number, number];
      const [bx, by] = convert(x1, y1) as [number, number];
      boxes.push([Math.min(ax, bx), Math.min(ay, by), Math.abs(ax - bx), Math.abs(ay - by)]);
    }
  });
  return boxes;
}

function expectPath(boxes: number[][], ...expected: number[]) {
  expect(
    boxes.some((box) => expected.every((value, i) => Math.abs((box[i] ?? Infinity) - value) < 0.003)),
    `Ścieżka w mm x,y,w,h: ${expected.join(', ')}`,
  ).toBe(true);
}

it('zapisuje skalę 1:1, odbicie B, stronę krawędzi, zakładkę i pary krzyży w końcowych operatorach PDF', async () => {
  const size = { l: 800, w: 60, t: 18 };
  const base: Hole = {
    kind: 'hole',
    face: 'B',
    x: 780,
    y: 10,
    z: 0,
    dia: 5,
    depth: 12,
    purpose: 'shelfPin',
    by: 'diy',
  };
  const faces = drillingFaces(size, [
    base,
    { ...base, x: 625 },
    { ...base, x: 580 },
    { ...base, x: 70 },
    { ...base, x: 400, by: 'service' },
    { ...base, face: 'S1', x: 0, y: 17, z: 9, dia: 7 },
    { ...base, face: 'A', by: 'service' },
  ]);
  const data = {
    projectName: 'Próba 1:1',
    patterns: [{ id: 'W1', labels: ['B1', 'B2'], ...size, faces }],
    cards: [],
    warnings: ['Sprawdź dane okucia.'],
  };
  const pdf = getDocument({
    data: await createDrillingTemplatesPdf(fonts, data, date),
    useSystemFonts: false,
    verbosity: 0,
  });
  try {
    const doc = await pdf.promise;
    // Indeks, trzy niepuste strefy lica B i strona krawędzi. Między 220 mm a 730 mm zostaje puste pole.
    expect(doc.numPages).toBe(5);
    const first = await doc.getPage(2);
    const second = await doc.getPage(3);
    expect(await text(first)).toContain('Odwróć płytę na lico B');
    expect(await text(first)).toContain('Użyj dla: B1, B2');
    expect(await text(second)).toContain('170 mm w prawo od S2');
    expect(await text(await doc.getPage(4))).toContain('680 mm w prawo od S2');
    const edge = await doc.getPage(5);
    expect(await text(edge)).toContain('Patrz od krawędzi S1');
    const a = await paths(first);
    const b = await paths(second);
    // B: wejście x=780 na płycie 800 mm leży 20 mm od S2 i 10 mm od D1.
    expectPath(a, 15 + 20 - 2.5, 46 + 60 - 10 - 2.5, 5, 5);
    expectPath(a, 15 + 20 - 0.5, 46 + 60 - 10 - 0.5, 1, 1);
    // S1: 43 mm od D2 i 9 mm od B, średnica 7 mm.
    expectPath(await paths(edge), 15 + 43 - 3.5, 46 + 18 - 9 - 3.5, 7, 7);
    // Środek otworu i obydwa znaki pasowania są w tej samej pozycji po przesunięciu papieru o 170 mm.
    for (const [graphics, start] of [
      [a, 0],
      [b, 170],
    ] as const) {
      expectPath(graphics, 15 + 175 - start - 2.5, 46 + 60 - 10 - 2.5, 5, 5);
      for (const v of [15, 45]) expectPath(graphics, 15 + 175 - start - 2, 46 + 60 - v - 2, 4, 4);
    }
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      expect(page.view).toEqual([0, 0, A4_PT.width, A4_PT.height]);
      expect(await text(page)).toContain('Drukuj 100% / rzeczywisty rozmiar');
      const graphics = await paths(page);
      expectPath(graphics, 15, 237, 50, 50);
      expectPath(graphics, 85, 270, 100, 0);
      for (let x = 0; x <= 100; x += 10) expectPath(graphics, 85 + x, 270, 0, x % 50 === 0 ? 6 : 4);
    }
  } finally {
    await pdf.destroy();
  }
});

it.each(['r1a', 'r1b'] as const)(
  'drukuje każdą strefę DIY wzorca %s raz z numerami z karty',
  async (key) => {
    const project = presets[key];
    const data = drillingDocuments(build(project, defaultCatalog), defaultCatalog, project.name);
    const bytes = await createDrillingTemplatesPdf(fonts, data, date);
    const pdf = getDocument({ data: bytes, useSystemFonts: false, verbosity: 0 });
    try {
      const doc = await pdf.promise;
      expect(doc.numPages).toBe(key === 'r1a' ? 89 : 109);
      const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1).then(text)));
      for (const tilePage of pages.slice(1)) {
        expect(tilePage).toMatch(/Szablon W\d+\//);
        expect(tilePage).toContain('Przed wierceniem potwierdź');
        expect(tilePage).toContain('Drukuj 100% / rzeczywisty rozmiar');
      }
      if (data.warnings.length) expect(pages.join(' ')).toContain('Do potwierdzenia przed wierceniem');
      let expectedTiles = 0;
      for (const pattern of data.patterns) {
        for (const face of pattern.faces) {
          const tiles = templateTiles(face);
          if (tiles.length) expect(pages.join(' ')).toContain(pattern.labels.join(', '));
          const printedNumbers = new Set<number>();
          for (const tile of tiles) {
            const code = `Szablon ${pattern.id}/${face.face}/${tile.col + 1}.${tile.row + 1}`;
            const page = pages.find((s) => s.includes(`${code} `));
            expect(page, code).toBeDefined();
            for (const match of page?.matchAll(/#(\d+)/g) ?? []) printedNumbers.add(Number(match[1]));
          }
          expect([...printedNumbers].sort()).toEqual(
            face.holes
              .filter((h) => h.by === 'diy')
              .map((h) => h.number)
              .sort(),
          );
          expectedTiles += tiles.length;
        }
      }
      expect(expectedTiles).toBeGreaterThan(0);
      expect(pages.filter((s) => s.includes('Szablon W'))).toHaveLength(expectedTiles);
    } finally {
      await pdf.destroy();
    }
  },
  60000,
);
