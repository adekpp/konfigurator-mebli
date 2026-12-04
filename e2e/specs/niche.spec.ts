import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('edytuje pomiary i przeszkody R4 oraz pobiera wspólne drzwi i instrukcję trzech korpusów', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r4');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  const width = page.getByRole('spinbutton', { name: 'Szerokość przy podłodze' });
  await expect(width).toHaveValue('2400');
  await width.fill('2390');
  await width.press('Enter');
  await expect(page.getByText(/Korpusy łącznie 2290 × 2390 × 635/)).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(width).toHaveValue('2400');
  await page.getByRole('button', { name: 'Dodaj przeszkodę' }).click();
  const obstacle = page.getByRole('group', { name: 'Przeszkoda 2', exact: true });
  await obstacle.getByLabel('Pozycja X').fill('350');
  await obstacle.getByLabel('Pozycja X').press('Enter');
  await nav.getByRole('button', { name: 'Podsumowanie' }).click();
  await expect(page.getByText(/Przeszkoda.*korpus B1/i).first()).toBeVisible();
  await nav.getByRole('button', { name: 'Wnęka' }).click();
  await page.getByRole('button', { name: 'Usuń przeszkodę 2' }).click();
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();
  await page.reload();
  await nav.getByRole('button', { name: 'Wnęka' }).click();
  await expect(width).toHaveValue('2400');
  await expect(page.getByRole('group', { name: 'Przeszkoda 2', exact: true })).toHaveCount(0);
  await nav.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  const leaves = page.getByRole('combobox', { name: 'Liczba skrzydeł' });
  await leaves.selectOption('4');
  await page.getByLabel('Edytowany korpus').selectOption({ label: 'SZ1-B3 · korpus dolny' });
  await expect(leaves).toHaveValue('4');
  await leaves.selectOption('3');
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 90_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const path = await file.path();
  await info.attach('R4-dokumentacja.zip', { path, contentType: 'application/zip' });
  const entries = unzipSync(await readFile(path));
  function content(name: string) {
    const bytes = entries[name];
    if (!bytes?.length) throw Error(`Brak ${name}`);
    return bytes;
  }
  const orders = Object.entries(entries)
    .filter(([k]) => k.startsWith('01_hurtownia_plyt/') && k.endsWith('.csv'))
    .map(([, v]) => strFromU8(v))
    .join('\n');
  for (const label of ['SZ1-MS-L', 'SZ1-MS-P', 'SZ1-BLD', 'SZ1-PT', 'SZ1-B3-WG']) expect(orders).toContain(label);
  expect(orders).toContain(';2540;103,2;');
  expect(strFromU8(content('04_okucia/lista_okuc.csv'))).toContain('fischer SX Plus');
  const json = JSON.parse(strFromU8(content('07_projekt/projekt.json')));
  expect(json.project.units[0].fronts).toHaveLength(1);
  expect(json.project.units[0].fronts[0].mount).toBe('niche');
  const task = getDocument({ data: content('06_montaz/instrukcja_montazu.pdf'), useSystemFonts: true });
  try {
    const pdf = await task.promise;
    const texts = [];
    for (let i = 1; i <= pdf.numPages; i++)
      texts.push(
        (await (await pdf.getPage(i)).getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' '),
      );
    const manual = texts.join(' ').replace(/\s+/gu, ' ');
    for (const text of ['Przytnij od strony ściany', 'spodu płyty nośnej', 'fischer SX Plus', 'Minifix'])
      expect(manual).toContain(text);
  } finally {
    await task.destroy();
  }
});

test('przekształca własną szafę z zachowaniem drzwi i wnętrza oraz cofa zmianę', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r1a');
  await page.getByRole('button', { name: 'Dopasuj tę szafę do wnęki' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Szerokość przy podłodze' })).toHaveValue('1700');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Szerokość', exact: true })).toHaveValue('1600');
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Drzwi przesuwne' }).click();
  await expect(page.getByLabel('System i profil uchwytu')).toHaveValue('sevroll-gemini-18');
});
