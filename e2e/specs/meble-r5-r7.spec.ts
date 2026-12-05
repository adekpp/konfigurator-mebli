import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('przełącza regał i szafkę RTV, zachowuje wnętrze przy zmianie typu i pokazuje wysuw', async ({ page }) => {
  await page.goto('/');
  const preset = page.getByRole('combobox', { name: /^Wzorzec / });
  const kind = page.getByLabel('Rodzaj mebla');
  await preset.selectOption('r5');
  await expect(kind).toHaveValue('shelving');
  await expect(page.getByLabel('Głębokość', { exact: true })).toHaveValue('350');
  await kind.selectOption('tvUnit');
  await expect(page.getByLabel('Szerokość', { exact: true })).toHaveValue('800');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(kind).toHaveValue('shelving');
  await preset.selectOption('r7');
  await expect(kind).toHaveValue('tvUnit');
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  const top = page.getByLabel('Górna płyta', { exact: true });
  await expect(top).toHaveValue('over');
  await top.selectOption('between');
  await expect(top).toHaveValue('between');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(top).toHaveValue('over');
  await expect(page.getByLabel('Model nóżek')).toHaveValue('gtv-sqa100-01');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: '3D', exact: true }).click();
  const scene = page.getByRole('region', { name: 'Podgląd 3D' });
  const model = scene.getByLabel('Element modelu');
  const fronts = model.locator('option[value$=":FZ"]');
  await expect(fronts).toHaveCount(2);
  const first = await fronts.first().getAttribute('value');
  if (!first) throw Error('Brak klucza frontu.');
  await model.selectOption(first);
  const open = scene.getByRole('button', { name: 'Wysunięcie szuflady' });
  await open.click();
  await expect(open).toHaveAttribute('aria-pressed', 'true');
  await open.click();
  await expect(open).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Pobierz CSV', exact: true }).click();
  const rows = (await readFile(await (await download).path(), 'utf8')).split('\r\n').map((line) => line.split(';'));
  const cap = rows.find((row) => row[1] === 'RTV1-WG');
  expect(cap?.slice(6, 8)).toEqual(['1800', '397']);
  const facades = rows.filter((row) => row[1]?.includes('-FZ'));
  expect(facades.flatMap((row) => row[1]?.split(', ') ?? [])).toHaveLength(2);
  expect(facades.every((row) => row[6] === '374' && row[7] === '328')).toBe(true);
});

test('zmienia zabudowę z trzema korpusami na regał i przywraca pomiary oraz wspólne drzwi', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r4');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Wymiary i korpus' }).click();
  const kind = page.getByLabel('Rodzaj mebla');
  await expect(kind).toHaveValue('builtIn');
  await kind.selectOption('shelving');
  await expect(kind).toHaveValue('shelving');
  await nav.getByRole('button', { name: 'Drzwi przesuwne' }).click();
  await expect(page.getByLabel('Liczba skrzydeł')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(page.getByLabel('Liczba skrzydeł')).toHaveValue('3');
  await nav.getByRole('button', { name: 'Wnęka' }).click();
  await expect(page.getByLabel('Szerokość przy podłodze')).toHaveValue('2400');
});

test('zapisuje zmiany komody i zamawia dopasowane fronty, mocowania i nóżki', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await page.goto('/');
  await page.getByRole('combobox', { name: /^Wzorzec / }).selectOption('r6');
  const kind = page.getByLabel('Rodzaj mebla');
  await expect(kind).toHaveValue('chest');
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  const outer = page.getByLabel('Szczelina przy obrysie korpusu');
  await outer.fill('3');
  await outer.press('Enter');
  const feet = page.getByLabel('Model nóżek');
  await feet.selectOption('gtv-sqa100-01');
  const height = page.getByLabel('Wysokość nóżek');
  await height.fill('105');
  await height.press('Enter');
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  await expect(outer).toHaveValue('3');
  await expect(height).toHaveValue('105');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Wnętrze' }).click();
  await page
    .getByRole('region', { name: 'Edytor wnętrza' })
    .getByRole('button', { name: /^Komora / })
    .first()
    .click();
  const placement = page.getByLabel('Położenie frontu szuflady');
  await expect(placement).toHaveValue('external');
  await placement.selectOption('internal');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(placement).toHaveValue('external');
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const bytes = await readFile(await file.path());
  await testInfo.attach('Komoda R6', { body: bytes, contentType: 'application/zip' });
  const entries = unzipSync(bytes);
  const entry = (path: string) => {
    const data = entries[path];
    if (!data?.length) throw Error(`Brak pliku ${path}`);
    return data;
  };
  const unit = JSON.parse(strFromU8(entry('07_projekt/projekt.json'))).project.units[0];
  expect(unit.construction.base).toMatchObject({ kind: 'legs', legSystemId: 'gtv-sqa100-01', h: 105 });
  expect(unit.construction.frontGaps.outer).toBe(3);
  const bill = strFromU8(entry('04_okucia/lista_okuc.csv'));
  for (const [id, n] of [
    ['gtv-sqa100-01', 6],
    ['gtv-ray-128', 4],
    ['blum-zsf39a2', 8],
  ] as const) {
    const row = bill.split(/\r?\n/).find((l) => l.includes(`;${id};`));
    expect(row?.split(';')[5]).toBe(String(n));
  }
  const csv = Object.entries(entries)
    .filter(([path]) => /^01_hurtownia_plyt\/formatki_.*\.csv$/.test(path))
    .map(([, data]) => strFromU8(data))
    .join('\n');
  expect(csv).toContain('994');
  const task = getDocument({ data: entry('06_montaz/instrukcja_montazu.pdf'), useSystemFonts: true });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBeGreaterThan(10);
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const t = await (await pdf.getPage(n)).getTextContent();
      pages.push(t.items.map((i) => ('str' in i ? i.str : '')).join(' '));
    }
    const manual = pages.join(' ').toLowerCase();
    expect(manual).toContain('nóżki');
    expect(manual).toContain('uchwyt');
  } finally {
    await task.destroy();
  }
});
