import { strFromU8, unzipSync } from 'fflate';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { hardwareListCsv } from '@/core/outputs/exporters/hardwareList';
import type { BillOfMaterials } from '@/core/outputs/types';
import { hardwareListWorkbookSheet } from '@/export/hardwareListXlsx';
import { writeWorkbook } from '@/export/writeWorkbook';
import { presets } from '@/state/presets';

async function openWorkbook(bom: BillOfMaterials, catalog = defaultCatalog) {
  const blob = await writeWorkbook([hardwareListWorkbookSheet(bom, catalog)]);
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const read = (file: string) => {
    const bytes = entries[file];
    if (!bytes) throw new Error(`Brak ${file} w XLSX.`);
    return strFromU8(bytes);
  };
  const sheet = read('xl/worksheets/sheet1.xml');
  const shared = read('xl/sharedStrings.xml');
  const strings = Array.from(shared.matchAll(/<si>\s*<t\b[^>]*>([\s\S]*?)<\/t>\s*<\/si>/g), (match) => match[1]);
  function cell(address: string) {
    const pattern = new RegExp(`<c\\b([^>]*\\br="${address}"[^>]*)>\\s*<v>([^<]*)</v>`);
    const match = pattern.exec(sheet);
    if (!match) return null;
    return match[1]?.includes('t="s"') ? strings[Number(match[2])] : Number(match[2]);
  }
  return { cell, sheet, shared };
}

it.each([
  { preset: 'r1a' as const, kits: 2, screws: 40, rail: 0.77, bands: 15.043, bandsWithAllowance: 15.403, stock: 1700 },
  { preset: 'r1b' as const, kits: 3, screws: 56, rail: 2.337, bands: 19.558, bandsWithAllowance: 19.978, stock: 3000 },
])('zapisuje rzeczywiste ilości i jednostki $preset w CSV i XLSX', async (fixture) => {
  const { bom } = build(presets[fixture.preset], defaultCatalog);
  const csv = hardwareListCsv(bom, defaultCatalog);
  expect(csv.startsWith('\ufeffRodzaj;')).toBe(true);
  expect(csv.endsWith('\r\n')).toBe(true);
  const rows = csv.slice(1).trimEnd().split('\r\n');
  const { cell } = await openWorkbook(bom);
  expect(cell('F1')).toBe('Ilość potrzebna');
  expect(cell('G1')).toBe('Do zakupu');
  function compare(id: string, required: number, purchase: number, unit: string, verified: string) {
    const index = rows.findIndex((row) => row.split(';')[1] === id);
    expect(index).toBeGreaterThan(0);
    const pol = (value: number) => String(value).replace('.', ',');
    expect(rows[index]).toContain(`;${pol(required)};${pol(purchase)};${unit};`);
    expect(rows[index]).toContain(`;${verified};`);
    const r = index + 1;
    expect([cell(`B${r}`), cell(`F${r}`), cell(`G${r}`), cell(`H${r}`), cell(`N${r}`)]).toEqual([
      id,
      required,
      purchase,
      unit,
      verified,
    ]);
    return r;
  }
  compare('gemini-18-zestaw', fixture.kits, fixture.kits, 'kpl', 'Nie');
  const pinRow = compare('podporka-polki-d5', 16, 16, 'szt', 'Tak');
  expect(cell(`D${pinRow}`)).toBe('282.24.710');
  expect(rows[pinRow - 1]).toContain(';282.24.710;');
  compare('wkret-konfirmat-7x50', fixture.screws, fixture.screws, 'szt', 'Tak');
  compare('rura-drazka-owalna-30x15', fixture.rail, fixture.rail, 'mb', 'Tak');
  compare('abs-22x0.8-bialy', fixture.bands, fixture.bandsWithAllowance, 'mb', 'Tak');
  const trackRow = compare('gemini-18-tor-dolny', 1, 1, 'szt', 'Tak');
  expect(cell(`K${trackRow}`)).toBe(fixture.stock);
  expect(rows[trackRow - 1]).toContain(`;${fixture.stock};`);
  const ids = [...bom.hardware, ...bom.linear, ...bom.edgeBands].map(({ itemId }) => itemId).toSorted();
  expect(
    rows
      .slice(1)
      .map((row) => row.split(';')[1])
      .toSorted(),
  ).toEqual(ids);
  expect(
    rows
      .slice(1)
      .map((_, index) => cell(`B${index + 2}`))
      .toSorted(),
  ).toEqual(ids);
});

it('zachowuje liczbowe opakowania i zapisuje nazwę podobną do formuły jako tekst', async () => {
  const support = defaultCatalog.item('podpora-drazka-srodkowa-hettich-41');
  if (!support) throw new Error('Brak podpory Hettich w katalogu.');
  const catalog = {
    ...defaultCatalog,
    item: (id: string) => (id === support.id ? { ...support, alternatives: ['TEST-001'] } : defaultCatalog.item(id)),
  };
  const bom: BillOfMaterials = {
    hardware: [
      {
        itemId: support.id,
        name: '@test;"Łącznik"\nwkręt',
        unit: 'szt',
        verified: false,
        qty: 17,
        packSize: 10,
        packages: 2,
        purchaseQty: 20,
      },
    ],
    linear: [],
    edgeBands: [],
  };
  const csv = hardwareListCsv(bom, catalog);
  expect(csv).toContain(`"'@test;""Łącznik""\r\nwkręt";17;20;szt;10;2;`);
  expect(csv).toContain(';9120560;');
  expect(csv).toContain(';TEST-001;Nie;');
  const { cell, sheet, shared } = await openWorkbook(bom, catalog);
  expect([cell('D2'), cell('F2'), cell('G2'), cell('I2'), cell('J2'), cell('M2')]).toEqual([
    '9120560',
    17,
    20,
    10,
    2,
    'TEST-001',
  ]);
  expect(sheet).not.toContain('<f>');
  expect(shared).toContain('@test;');
  expect(shared).toContain('Łącznik');
});
