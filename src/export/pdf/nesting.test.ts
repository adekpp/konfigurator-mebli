import { readFileSync } from 'node:fs';
import { getDocument, OPS, type PDFPageProxy, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decimalForCutList as decimal } from '@/core/outputs/exporters/cutListTables';
import { materialInputs } from '@/nesting/materials';
import { nestMaterials } from '@/nesting/nestMaterials';
import { presets } from '@/state/presets';
import { PDF_FONT_URLS } from './fonts';
import { createNestingPdf, type NestingPdfData } from './nesting';
import { A4_PT } from './units';

const fonts = { regular: readFileSync(PDF_FONT_URLS.regular), bold: readFileSync(PDF_FONT_URLS.bold) };
const creationDate = new Date('2026-12-04T00:00:00Z');

async function open(data: NestingPdfData) {
  const bytes = await createNestingPdf(fonts, data, creationDate);
  return getDocument({ data: bytes, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
}

async function text(page: PDFPageProxy) {
  return (await page.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' ');
}

/** Prostokąty w punktach na fizycznej stronie, już po zastosowaniu transformacji PDF. */
async function boxes(page: PDFPageProxy) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const stack: number[][] = [];
  let matrix = [1, 0, 0, 1, 0, 0];
  const result: { x: number; y: number; w: number; h: number }[] = [];
  fnArray.forEach((op, i) => {
    const args = argsArray[i];
    if (op === OPS.save || op === OPS.paintFormXObjectBegin) stack.push(matrix);
    if (op === OPS.restore || op === OPS.paintFormXObjectEnd) matrix = stack.pop() ?? matrix;
    if (op === OPS.transform) matrix = Util.transform(matrix, args);
    if (op === OPS.paintFormXObjectBegin && args[0]) matrix = Util.transform(matrix, args[0]);
    if (op === OPS.constructPath && args[2]) {
      const [x0, y0, x1, y1] = args[2];
      const a: [number, number] = [x0, y0];
      const b: [number, number] = [x1, y1];
      Util.applyTransform(a, matrix);
      Util.applyTransform(b, matrix);
      result.push({
        x: Math.min(a[0], b[0]),
        y: A4_PT.height - Math.max(a[1], b[1]),
        w: Math.abs(a[0] - b[0]),
        h: Math.abs(a[1] - b[1]),
      });
    }
  });
  expect(fnArray).not.toContain(OPS.paintImageXObject);
  return result;
}

it.each([presets.r1a, presets.r1b])('rysuje rzeczywiste arkusze i etykiety projektu $name', async (project) => {
  const layouts = nestMaterials(
    materialInputs(build(project, defaultCatalog).cutList, defaultCatalog, project.cuttingService),
  );
  const task = await open({ projectName: project.name, profileName: project.cuttingService.name, layouts });
  try {
    const doc = await task.promise;
    let number = 0;
    for (const material of layouts) {
      for (const [i, sheet] of material.sheets.entries()) {
        const page = await doc.getPage(++number);
        const printed = await text(page);
        for (const metadata of [
          project.name,
          project.cuttingService.name,
          material.name,
          material.boardId,
          `Arkusz ${i + 1} z ${material.sheets.length}`,
          `grubość ${decimal(material.thickness)} mm`,
          `rzaz ${decimal(material.kerf)} mm`,
          `okrawanie ${decimal(material.trim)} mm`,
        ])
          expect(printed).toContain(metadata);
        const graphic = await boxes(page);
        const stock = graphic.find(
          (r) => r.w > 250 && r.h > 160 && Math.abs(r.w / r.h - material.sheetWidth / material.sheetHeight) < 0.00001,
        );
        expect(stock).toBeDefined();
        if (!stock) throw new Error('Brak obrysu arkusza.');
        const k = stock.w / material.sheetWidth;
        for (const p of sheet.placements) {
          expect(printed).toContain(p.label);
          expect(printed).toContain(`${decimal(p.width)} × ${decimal(p.height)}`);
          expect(
            graphic.some(
              (r) =>
                Math.abs(r.x - stock.x - p.x * k) < 0.02 &&
                Math.abs(r.y - stock.y - p.y * k) < 0.02 &&
                Math.abs(r.w - p.width * k) < 0.02 &&
                Math.abs(r.h - p.height * k) < 0.02,
            ),
          ).toBe(true);
          if (p.rotated) expect(printed).toContain('90°');
        }
      }
    }
    expect(doc.numPages).toBe(number);
  } finally {
    await task.destroy();
  }
});

it('podaje rzeczywiste nieumieszczone sztuki także dla materiału bez żadnego zakupionego arkusza', async () => {
  const project = presets.r1a;
  const profile = { ...project.cuttingService, sheet: { l: 2600, w: 200 } };
  const layouts = nestMaterials(materialInputs(build(project, defaultCatalog).cutList, defaultCatalog, profile));
  expect(layouts.some((m) => !m.sheets.length && m.unplaced.length)).toBe(true);
  const task = await open({ projectName: project.name, profileName: profile.name, layouts });
  try {
    const doc = await task.promise;
    let page = 0;
    for (const material of layouts) {
      page += material.sheets.length;
      if (!material.unplaced.length) continue;
      const list = await text(await doc.getPage(++page));
      expect(list).toContain(material.boardId);
      expect(list).toContain(`Nieumieszczone formatki (${material.unplaced.length})`);
      for (const part of material.unplaced) expect(list).toContain(part.label);
      for (const sheet of material.sheets)
        for (const part of sheet.placements) expect(list).not.toContain(`${part.label} `);
    }
    expect(doc.numPages).toBe(page);
  } finally {
    await task.destroy();
  }
});
