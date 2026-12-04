import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('wyposaża trzy komory w garderobę GTV, pokazuje ruch i zamawia zapisane komplety', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  const width = page.getByLabel('Szerokość', { exact: true });
  await width.fill('2352');
  await width.press('Enter');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Wnętrze' }).click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const cells = editor.getByRole('button', { name: /^Komora / });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const set = inspector.getByRole('combobox', { name: 'Zestaw wyposażenia' });
  await cells.first().click();
  await set.selectOption('gtv-wg-pobuw80-10');
  await expect(inspector.getByText(/wymaga światła/)).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await inspector.getByLabel('Liczba części').selectOption('3');
  await inspector.getByRole('button', { name: 'Przegrody pionowe' }).click();
  await expect(cells).toHaveCount(3);
  const kits = [
    { sku: 'WG-POBUW80-10', name: 'Półka na buty', kind: 'shoeRack' },
    { sku: 'WG-WSPOD80-10', name: 'Spodniarka', kind: 'trouserRack' },
    { sku: 'PG-ST6083-20', name: 'Winda ubraniowa', kind: 'lift' },
  ] as const;
  for (const [index, kit] of kits.entries()) {
    await cells.nth(index).click();
    await set.selectOption(`gtv-${kit.sku.toLowerCase()}`);
    await expect(editor.getByLabel(new RegExp(`^${kit.name}`))).toHaveCount(1);
  }
  const load = inspector.getByLabel('Planowane obciążenie windy');
  await load.fill('7');
  await load.press('Enter');
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await nav.getByRole('button', { name: 'Wnętrze' }).click();
  await cells.last().click();
  await expect(load).toHaveValue('7');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: '3D', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Podgląd 3D' });
  await expect(preview.locator('canvas')).toBeVisible();
  for (const [index, kit] of kits.entries()) {
    await preview
      .getByRole('combobox', { name: 'Element modelu' })
      .selectOption({ label: `SZ1-WYP${index + 1} · ${kit.name}` });
    const open = preview.getByRole('button', { name: 'Pozycja robocza' });
    await open.click();
    await expect(open).toHaveAttribute('aria-pressed', 'true');
  }
  await testInfo.attach('Opuszczony pantograf', { body: await preview.screenshot(), contentType: 'image/png' });
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [zip] = await Promise.all([
    page.waitForEvent('download', { timeout: 75_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const bytes = await readFile(await zip.path());
  await testInfo.attach('Garderoba GTV', { body: bytes, contentType: 'application/zip' });
  const files = unzipSync(bytes);
  function entry(path: string) {
    const data = files[path];
    if (!data?.length) throw Error(`Brak pliku ${path}`);
    return data;
  }
  const saved = JSON.parse(strFromU8(entry('07_projekt/projekt.json'))).project.units[0].bodies[0].tiers[0].interior
    .children;
  const csv = strFromU8(entry('04_okucia/lista_okuc.csv'));
  for (const [index, kit] of kits.entries()) {
    expect(saved[index].insert).toMatchObject({ systemId: `gtv-${kit.sku.toLowerCase()}`, kind: kit.kind });
    expect(csv.split('\r\n').find((row) => row.includes(kit.sku))).toContain(';1;1;kpl;');
  }
  expect(saved[2].insert.params.load).toBe(7);
  const pdfTask = getDocument({ data: entry('06_montaz/instrukcja_montazu.pdf'), verbosity: 0, useSystemFonts: false });
  try {
    const pdf = await pdfTask.promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const pg = await pdf.getPage(i);
      pages.push((await pg.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' '));
      pg.cleanup();
    }
    for (const [index, kit] of kits.entries()) {
      const step = pages.find((text) => text.includes(`Zamontuj SZ1-WYP${index + 1}`));
      expect(step).toContain(kit.sku);
      expect(step).toContain('Płyty nośne');
    }
  } finally {
    await pdfTask.destroy();
  }
});
