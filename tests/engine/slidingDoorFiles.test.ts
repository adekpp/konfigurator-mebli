import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { buildFrontView } from '@/drawings/frontView';
import { createDoorOrderPdf } from '@/export/pdf/doorOrder';
import { PDF_FONT_URLS } from '@/export/pdf/fonts';
import { doorOrderForm, slidingDoorCutSheets, slidingDoorOrderCsv } from '@/export/slidingDoorFiles';
import { writeWorkbook } from '@/export/writeWorkbook';
import { presets } from '@/state/presets';
import { frontDrawingInput } from '@/ui/drawings/frontDrawingInput';

const fonts = { regular: readFileSync(PDF_FONT_URLS.regular), bold: readFileSync(PDF_FONT_URLS.bold) };

async function orderText(data: ReturnType<typeof slidingDoorDocuments>) {
  const bytes = await createDoorOrderPdf(fonts, doorOrderForm(data), new Date('2026-12-04T00:00:00Z'));
  const task = getDocument({ data: bytes, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const text = await (await pdf.getPage(i)).getTextContent();
      pages.push(text.items.map((item) => ('str' in item ? item.str : '')).join(' '));
    }
    return pages.join(' ').replace(/\s+/gu, ' ');
  } finally {
    await task.destroy();
  }
}

it.each([
  { preset: 'r1a' as const, opening: 1564, leaves: 2, width: 789, filling: 782, stock: 1700 },
  { preset: 'r1b' as const, opening: 2364, leaves: 3, width: 798, filling: 791, stock: 3000 },
])('eksportuje komplet dokumentów drzwi dla $preset', async ({ preset, opening, leaves, width, filling, stock }) => {
  const project = presets[preset];
  const data = slidingDoorDocuments(project, build(project, defaultCatalog), defaultCatalog);
  const csv = slidingDoorOrderCsv(data);
  expect(csv.startsWith('\ufeffZamówienie drzwi przesuwnych na wymiar\r\n')).toBe(true);
  expect(csv).toContain(`;${opening};2164;${leaves};Nie\r\n`);
  expect(csv).toContain(`;1;Tylny;${width};2122;Płyta wiórowa laminowana 18 mm, biała (uni);18\r\n`);
  expect(csv).toContain(';2;Przedni;');
  expect(csv).not.toContain('Rzaz');

  const printed = await orderText(data);
  expect(printed).not.toContain('Rzaz');
  for (const value of [
    'Zamówienie drzwi przesuwnych na wymiar',
    'Sevroll Gemini 18',
    'Fiona',
    'Skrzydła',
    String(opening),
    String(width),
    '2122',
    'Płyta wiórowa',
    'Do potwierdzenia',
  ]) {
    expect(printed).toContain(value);
  }

  const sheets = slidingDoorCutSheets(data);
  const book = await writeWorkbook(sheets);
  const files = unzipSync(new Uint8Array(await book.arrayBuffer()));
  const xml = (path: string) => {
    const entry = files[path];
    if (!entry) throw new Error(`Brak ${path} w skoroszycie`);
    return strFromU8(entry);
  };
  for (const title of ['Profile i tory', 'Wypełnienia', 'Rozkrój 1D', 'Warunki'])
    expect(xml('xl/workbook.xml')).toContain(title);
  const ids = xml('xl/sharedStrings.xml');
  expect(ids).toContain('bez kierunku');
  expect(ids).toContain('wymiar krytyczny ±0,5');
  for (const id of [
    'SZ1-TG',
    'SZ1-TD',
    'SZ1-SK1-PRF:L',
    'SZ1-SK1-WP',
    'gemini-18-tor-dolny',
    'gemini-18-katownik-mini',
    'SZ1-SK1-KD',
  ])
    expect(ids).toContain(id);
  const fillings = xml('xl/worksheets/sheet2.xml');
  expect(fillings.match(/<row\b/g)).toHaveLength(leaves + 1);
  expect(fillings).toContain(`<v>${filling}</v>`);
  expect(fillings).toContain('<v>2120</v>');
  const bars = xml('xl/worksheets/sheet3.xml');
  expect(bars).toContain(`<v>${stock}</v>`);
  expect(bars).toContain('<v>2700</v>');
  expect(bars).toContain(`<v>${opening}</v>`);
  // MINI: 2 × 756 mm na sztandze 1700 (R1a) / 3 × 765 na 2350 (R1b), wraz z rzazem 4,4 mm po skróceniu.
  const railLength = preset === 'r1a' ? 756 : 765;
  expect(bars.split(`<v>${railLength}</v>`)).toHaveLength(leaves + 1);
  expect(bars).toContain(`<v>${preset === 'r1a' ? 179.2 : 41.8}</v>`);
  expect(bars).toContain(`<v>${railLength + 4.4}</v>`);
  expect(ids).toContain('Do potwierdzenia');
  expect(xml('xl/worksheets/sheet4.xml')).toContain(`<v>${data.kerf}</v>`);
});

it('podaje wariant domykacza Gemini H − 44 i pionowy kierunek słojów dębowych wypełnień', async () => {
  const project = {
    ...presets.r1a,
    units: presets.r1a.units.map((unit) => ({
      ...unit,
      materials: { ...unit.materials, fronts: 'egger-h1145-st10-18' },
      fronts: unit.fronts.map((front) => (front.kind === 'sliding' ? { ...front, softClose: true } : front)),
    })),
  };
  const data = slidingDoorDocuments(project, build(project, defaultCatalog), defaultCatalog);
  expect(data.fronts[0]?.leaves[0]?.height).toBe(2120);
  const csv = slidingDoorOrderCsv(data);
  expect(csv).toContain(';2164;2;Top SV lub Central SV\r\n');
  expect(csv).toContain('(słoje wzdłuż wysokości);18');
  const pdf = await orderText(data);
  expect(pdf).toContain('Top SV lub Central SV');
  expect(pdf).toContain('słoje wzdłuż wysokości');
  const book = await writeWorkbook(slidingDoorCutSheets(data));
  const entry = unzipSync(new Uint8Array(await book.arrayBuffer()))['xl/sharedStrings.xml'];
  expect(entry && strFromU8(entry)).toContain('wzdłuż wysokości');
});

it('rozdziela fizyczne zestawy dwustronne w zamówieniu, rozkroju i rzutach', async () => {
  const project = structuredClone(presets.r1a);
  const unit = project.units[0];
  const front = unit?.fronts[0];
  if (!unit || front?.kind !== 'sliding') throw new Error('Brak wzorca R1a');
  unit.construction.back = { kind: 'none' };
  unit.fronts.push({ ...front, id: `n${project.nextId++}`, side: 'rear', leafCount: 3, leaves: [] });
  const design = build(project, defaultCatalog);
  const data = slidingDoorDocuments(project, design, defaultCatalog);
  expect(data.complete).toBe(true);
  expect(data.fronts.map(({ side, leaves }) => [side, leaves.length])).toEqual([
    ['front', 2],
    ['rear', 3],
  ]);
  expect(data.cuts.filter(({ kind }) => kind === 'track').map(({ label }) => label)).toEqual([
    'SZ1-PRZ-TG',
    'SZ1-PRZ-TD',
    'SZ1-TYL-TG',
    'SZ1-TYL-TD',
  ]);
  const csv = slidingDoorOrderCsv(data);
  const pdf = await orderText(data);
  const workbook = await writeWorkbook(slidingDoorCutSheets(data));
  const cells = unzipSync(new Uint8Array(await workbook.arrayBuffer()))['xl/sharedStrings.xml'];
  expect(cells).toBeDefined();
  for (const text of [csv, pdf, cells && strFromU8(cells)]) {
    expect(text).toContain('SZ1 · przód');
    expect(text).toContain('SZ1 · tył');
  }
  expect(cells && strFromU8(cells)).toContain('SZ1-TYL-SK3-WP');
  const frontView = frontDrawingInput(design, unit);
  const rearView = frontDrawingInput(design, unit, 'rear');
  expect(frontView.doors).toHaveLength(2);
  expect(rearView.doors).toHaveLength(3);
  const firstLeaf = rearView.doors?.find(({ channel }) => channel === 0);
  const firstShape = buildFrontView(rearView, true)?.layers.find(({ name }) => name === 'DOORS_REAR')?.entities[0];
  expect(firstLeaf).toBeDefined();
  expect(firstShape).toMatchObject({
    kind: 'rectangle',
    bounds: { min: { x: unit.dims.w - (firstLeaf?.x1 ?? 0) } },
  });
});
