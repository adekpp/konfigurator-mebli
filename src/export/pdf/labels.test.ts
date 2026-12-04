import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectJson } from '@/core/model/file';
import { PDF_FONT_URLS } from './fonts';
import { createLabelsPdf } from './labels';
import { panelLabels } from './labelsData';

it('drukuje każdą sztukę raz, z obrzeżami z jej własnej ramy, także gdy lista hurtowa grupuje lustrzane boki', async () => {
  const file = new URL('../../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error('Niepoprawny wzorzec R1a.');
  const design = build(decoded.project, defaultCatalog);
  const labels = panelLabels(design.cutList, design.panels, defaultCatalog);
  expect(design.cutList[0]?.labels).toEqual(['SZ1-BL', 'SZ1-BP']);
  expect(labels[0]?.bands).toEqual(['D1, S1 — Obrzeże ABS 22×0,8 mm, białe']);
  expect(labels[1]?.bands).toEqual(['D1, S2 — Obrzeże ABS 22×0,8 mm, białe']);

  const fonts = { regular: readFileSync(PDF_FONT_URLS.regular), bold: readFileSync(PDF_FONT_URLS.bold) };
  // Drugi komplet zapewnia przejście na następną stronę, niezależnie od wysokości karty.
  const secondSet = labels.map((panel) => ({ ...panel, label: panel.label.replace('SZ1', 'SZ2') }));
  const all = [...labels, ...secondSet];
  const bytes = await createLabelsPdf(fonts, all, new Date('2026-12-04T00:00:00Z'));
  const task = getDocument({ data: bytes, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBeGreaterThan(1);
    const printed: string[] = [];
    let complete = '';
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const text = (await page.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' ');
      const pageLabels = text.match(/SZ[12]-[A-Z0-9-]+/g) ?? [];
      expect(pageLabels.length).toBeGreaterThan(0);
      for (const field of ['Do cięcia:', 'Gotowa:']) {
        expect(text.split(field).length - 1).toBe(pageLabels.length);
      }
      printed.push(...pageLabels);
      complete += text;
    }
    expect(printed.toSorted()).toEqual(all.map(({ label }) => label).toSorted());
    expect(complete).toContain('Do cięcia: 2299,2 × 646,2 mm');
    expect(complete).toContain('Gotowa: 2300 × 647 mm');
    expect(complete).toContain('D1, S2 — Obrzeże ABS 22×0,8 mm, białe');
  } finally {
    await task.destroy();
  }
});
