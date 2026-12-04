import { readFileSync } from 'node:fs';
import { getDocument, OPS, type PDFPageProxy, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectFile } from '@/core/model/file';
import { presets } from '@/state/presets';
import modularProject from '../../../fixtures/projects/M5-korpusy-2x2.json';
import laguna from '../../../fixtures/projects/M5-laguna-rama-gama.json';
import { type AssemblyManualData, assemblyManualData, TOOL_NAMES } from '../assemblyManualData';
import { createAssemblyManualPdf, type ManualImages } from './assemblyManual';
import { PDF_FONT_URLS } from './fonts';
import { A4_PT, mmToPt } from './units';

const date = new Date('2026-12-04T00:00:00Z');
const fonts = { regular: readFileSync(PDF_FONT_URLS.regular), bold: readFileSync(PDF_FONT_URLS.bold) };
// Powtarzalny, biały JPEG 4:3. Integracja z rendererem 2000 × 1500 jest sprawdzana również w przeglądarce.
const bytes = new Uint8Array(
  Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAADAAQDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AL+AD//Z',
    'base64',
  ),
);

function images(data: AssemblyManualData): ManualImages {
  const steps: ManualImages['steps'] = {};
  const overlays: Record<string, string> = {};
  data.steps.forEach((s, i) => {
    steps[s.id] = bytes;
    overlays[s.id] =
      `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1500" viewBox="0 0 2000 1500"><rect x="${200 + i * 5}" y="300" width="35" height="45" fill="#030"/></svg>`;
  });
  return { cover: bytes, steps, overlays };
}

async function text(page: PDFPageProxy) {
  const content = await page.getTextContent();
  return content.items
    .map((item) => ('str' in item ? item.str : ''))
    .join(' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

type Box = { x: number; y: number; w: number; h: number };

/** To samo odwzorowanie operatorów PDF dla obrazów, obrysów wymiarowych i nakładek SVG. */
async function geometry(page: PDFPageProxy) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const raster: Box[] = [],
    paths: Box[] = [],
    stack: number[][] = [];
  let matrix = [1, 0, 0, 1, 0, 0];
  const box = (x1: number, y1: number, x2: number, y2: number) => {
    const a: [number, number] = [x1, y1],
      b: [number, number] = [x2, y2];
    Util.applyTransform(a, matrix);
    Util.applyTransform(b, matrix);
    return {
      x: Math.min(a[0], b[0]),
      y: A4_PT.height - Math.max(a[1], b[1]),
      w: Math.abs(a[0] - b[0]),
      h: Math.abs(a[1] - b[1]),
    };
  };
  fnArray.forEach((op, i) => {
    const args = argsArray[i];
    if (op === OPS.save || op === OPS.paintFormXObjectBegin) stack.push(matrix);
    if (op === OPS.restore || op === OPS.paintFormXObjectEnd) matrix = stack.pop() ?? matrix;
    if (op === OPS.transform) matrix = Util.transform(matrix, args);
    if (op === OPS.paintFormXObjectBegin && args[0]) matrix = Util.transform(matrix, args[0]);
    if (op === OPS.paintImageXObject) raster.push(box(0, 0, 1, 1));
    if (op === OPS.constructPath && args[2]) paths.push(box(args[2][0], args[2][1], args[2][2], args[2][3]));
  });
  return { raster, paths };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.02;

it('drukuje osadzenie nadstawek, ich prześwit, pięć rzeczywistych styków i kolejność wyposażenia', async () => {
  const decoded = decodeProjectFile(modularProject);
  if (!decoded.ok) throw Error('Brak wzorca dwóch brył z nadstawkami');
  const design = build(decoded.project, defaultCatalog);
  const data = assemblyManualData(decoded.project, design, defaultCatalog);
  const pdf = getDocument({ data: await createAssemblyManualPdf(fonts, data, images(data), date), verbosity: 0 });
  try {
    const doc = await pdf.promise;
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1).then(text)));
    expect(doc.numPages).toBe(83);
    expect(pages.at(-1)).toContain('mocowanie do ściany wykonane w krokach 46, 63');
    expect(pages.at(-1)).toContain('Sprawdź wszystkie połączenia korpusów wykonane w krokach');
    const indexed = (fragment: string) => pages.findIndex((p) => p.includes(fragment));
    const base = indexed('Ustaw i wypoziomuj SZ1-B2');
    const top = indexed('Osadź nadstawkę SZ1-B2-K2 na SZ1-B2');
    const fitting = indexed('Osadź drążek');
    expect(base).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(base);
    expect(fitting).toBeGreaterThan(top);
    expect(pages[top]).toContain('300 mm');
    expect(pages[top]).toContain('25 mm');
    expect(pages[top]).toContain('Podnośnik');
    expect(pages.filter((p) => p.includes('Połącz SZ1-'))).toHaveLength(5);
    expect(pages.some((p) => p.includes('Szacowana masa płyt'))).toBe(true);
    for (const [index, step] of data.steps.entries()) {
      const stepPage = pages.find((p) => p.includes(`Krok ${index + 1} z ${data.steps.length}`));
      expect(stepPage?.replace(/\s/gu, ''), step.title).toContain(step.title.replace(/\s/gu, ''));
    }
  } finally {
    await pdf.destroy();
  }
}, 30_000);

it.each([
  ['r1a', 37],
  ['r1b', 45],
] as const)(
  'drukuje kompletną instrukcję %s, obrysy 1:1 i wektor na właściwym obrazie każdego kroku',
  async (key, count) => {
    const p = presets[key],
      design = build(p, defaultCatalog),
      data = assemblyManualData(p, design, defaultCatalog);
    const pdf = getDocument({
      data: await createAssemblyManualPdf(fonts, data, images(data), date),
      useSystemFonts: false,
      verbosity: 0,
    });
    try {
      const doc = await pdf.promise;
      expect(doc.numPages).toBe(count);
      const cover = await text(await doc.getPage(1));
      expect(cover).toContain(p.name);
      for (const t of new Set(data.steps.flatMap((s) => s.tools))) expect(cover).toContain(TOOL_NAMES[t]);
      const inventory = await text(await doc.getPage(3));
      for (const part of data.parts) expect(inventory).toContain(part.label);
      const hardware = await doc.getPage(4),
        listing = await text(hardware);
      for (const entry of design.bom.hardware) {
        expect(listing).toContain(entry.itemId);
        expect(listing).toContain(`${entry.qty} ${entry.unit}`);
      }
      expect(listing).toContain('282.24.710');
      expect(listing).toContain('Brak wymiarów katalogowych');
      const { paths } = await geometry(hardware);
      for (const [w, h] of [
        [50, 0],
        [50, 7],
        [16, 3.5],
        [16, 1.2],
        [5, 5],
      ] as const)
        expect(
          paths.some((r) => near(r.w, mmToPt(w)) && near(r.h, mmToPt(h))),
          `Obrys ${w} × ${h} mm`,
        ).toBe(true);
      for (const [i, step] of data.steps.entries()) {
        const sheet = await doc.getPage(5 + i);
        expect(sheet.view).toEqual([0, 0, A4_PT.width, A4_PT.height]);
        const s = await text(sheet);
        expect(s).toContain(`Krok ${i + 1} z ${data.steps.length}`);
        expect(s).toContain(step.title);
        if (step.repeat > 1) expect(s).toContain(`Wykonaj ×${step.repeat}`);
        const { raster, paths } = await geometry(sheet);
        expect(raster).toHaveLength(1);
        const r = raster[0];
        if (!r) throw new Error('Brak ilustracji');
        const scale = r.w / 2000;
        expect(near(r.h, 1500 * scale)).toBe(true);
        expect(
          paths.some(
            (v) =>
              near(v.x, r.x + (200 + i * 5) * scale) &&
              near(v.y, r.y + 300 * scale) &&
              near(v.w, 35 * scale) &&
              near(v.h, 45 * scale),
          ),
          `Nakładka kroku ${i + 1}`,
        ).toBe(true);
      }
      const checks = await text(await doc.getPage(doc.numPages));
      expect(checks).toContain('Kontrola po montażu');
      expect(checks).toContain('Sprawdź mocowanie do ściany');
      expect(checks).toContain('płynny przesuw każdego skrzydła');
    } finally {
      await pdf.destroy();
    }
  },
);

it('drukuje obie tafle M5, instrukcję Laguna i rzeczywistą kolejność montażu ramy', async () => {
  const parsed = decodeProjectFile(laguna);
  if (!parsed.ok) throw Error('Uszkodzony wzorzec Laguna');
  const data = assemblyManualData(parsed.project, build(parsed.project, defaultCatalog), defaultCatalog);
  const pdf = getDocument({ data: await createAssemblyManualPdf(fonts, data, images(data), date), verbosity: 0 });
  try {
    const doc = await pdf.promise;
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
    const printed = await Promise.all(pages.map(text));
    const inventory = printed
      .slice(
        0,
        printed.findIndex((p) => p.includes('Wykaz okuć')),
      )
      .join(' ');
    expect(inventory).toContain('Wykaz formatek, tafli i odcinków');
    expect(inventory).toMatch(/SZ1-SK1-WP2.+?Mirox.+?1234 × 885 × 4 mm/u);
    expect(inventory).toMatch(/SZ1-SK2-WP.+?Mirox.+?2145 × 885 × 4 mm/u);
    const links = (await Promise.all(pages.map((p) => p.getAnnotations()))).flat();
    expect(links.some((link) => link.url === 'https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf')).toBe(
      true,
    );
    const steps = printed.filter((p) => /Krok \d+ z \d+/u.test(p));
    const first = steps.findIndex((p) => p.includes('Skrzydło 1 · Przygotuj rączki'));
    expect(first).toBeGreaterThan(-1);
    expect(steps[first]).toContain('Ø8 mm wyłącznie w ściance dostępowej');
    expect(steps[first + 1]).toContain('płytę 18 mm bez klina');
    expect(steps[first + 2]).toContain('Załóż łącznik nad wypełnieniem 1');
    expect(steps[first + 3]).toContain('Tylna folia przeciwodpryskowa SAFE+');
    expect(steps[first + 4]).toContain('Zamknij ramę');
    expect(steps[first + 5]).toContain('50 kg');
    expect(steps.filter((p) => p.includes('wózki na odpowiadający mu tor'))).toHaveLength(2);
    expect(steps.find((p) => p.includes('Wyreguluj skrzydła'))).toContain('Kluczem imbusowym 4 mm');
  } finally {
    await pdf.destroy();
  }
});

it('zachowuje wszystkie etykiety długiego kroku na opisanej kontynuacji', async () => {
  const project = presets.r1a,
    data = assemblyManualData(project, build(project, defaultCatalog), defaultCatalog);
  const template = data.steps.find((s) => s.phase === 'P2');
  if (!template) throw new Error('Brak podzespołu');
  const parts = Array.from({ length: 85 }, (_, i) => ({
    key: `p${i}`,
    label: `SZ1-K${i + 1}-PÓŁKA`,
    name: 'Półka',
    dimensions: '705 × 551 × 18 mm',
    length: 705,
    width: 551,
  }));
  const step = { ...template, parts: parts.map((p) => ({ key: p.key, state: 'new' as const })) };
  const long = { ...data, parts, steps: [step] };
  const pdf = getDocument({ data: await createAssemblyManualPdf(fonts, long, images(long), date), verbosity: 0 });
  try {
    const doc = await pdf.promise;
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1).then(text)));
    const first = pages.findIndex((s) => s.includes('Krok 1 z 1'));
    expect(pages[first + 1]).toContain('Wykaz części – ciąg dalszy');
    const printed = pages.slice(first, -1).join(' ');
    for (const { label } of parts) expect(printed).toContain(label);
  } finally {
    await pdf.destroy();
  }
});
