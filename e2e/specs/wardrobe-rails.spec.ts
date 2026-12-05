import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

test('rozmieszcza drążki w głąb i piętrowo, mierzy miejsce na ubrania i zachowuje układ w paczce', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  await inspector.getByRole('combobox', { name: /^Wzorzec / }).selectOption('empty');
  for (const [label, value] of [
    ['Szerokość', '950'],
    ['Głębokość', '1300'],
    ['Wysokość sufitu (opcjonalna)', '3000'],
  ] as const) {
    const dimension = inspector.getByLabel(label, { exact: true });
    await dimension.fill(value);
    await dimension.press('Enter');
  }
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const doors = steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true });
  const rear = inspector.getByRole('group', { name: 'Strona szafy' }).getByRole('button', { name: 'Tył' });
  await doors.click();
  await inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne', exact: true }).click();
  await rear.click();
  await inspector.getByRole('button', { name: 'Ustaw konstrukcję bez pleców' }).click();
  await inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne z tyłu' }).click();
  await inspector.getByLabel('Usztywnienie i mocowanie szafy').fill('Uzgodnione mocowanie według projektu wykonawcy.');
  await inspector.getByRole('button', { name: 'Zapisz sposób montażu' }).click();

  const openCell = async () => {
    await steps.getByRole('button', { name: 'Wnętrze', exact: true }).click();
    await page
      .getByRole('region', { name: 'Edytor wnętrza' })
      .getByRole('button', { name: /^Komora / })
      .first()
      .press('Enter');
  };
  await openCell();
  await inspector.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');
  const arrangement = inspector.getByRole('combobox', { name: 'Układ drążków' });
  const rails = page.getByRole('region', { name: 'Edytor wnętrza' }).locator('rect.interior-rail');
  await arrangement.selectOption('frontBack');
  await expect(rails).toHaveCount(2);
  const garmentDepth = inspector.getByLabel('Głębokość jednego rzędu ubrań', { exact: true });
  await garmentDepth.fill('580');
  await garmentDepth.press('Enter');
  await expect(inspector.getByText(/555\s*mm na rząd.*580\s*mm/)).toBeVisible();
  await garmentDepth.fill('540');
  await garmentDepth.press('Enter');
  await expect(inspector.getByText(/555\s*mm na rząd.*580\s*mm/)).toHaveCount(0);
  await arrangement.selectOption('upperLower');
  await expect(rails).toHaveCount(2);
  await arrangement.selectOption('both');
  await expect(rails).toHaveCount(4);
  await expect(page.getByRole('banner').getByRole('status')).toHaveText('Zapisano na tym urządzeniu');
  await page.reload();
  await openCell();
  await expect(arrangement).toHaveValue('both');
  await expect(garmentDepth).toHaveValue('540');
  await expect(rails).toHaveCount(4);

  await steps.getByRole('button', { name: 'Eksport', exact: true }).click();
  const download = page.waitForEvent('download', { timeout: 80_000 });
  await inspector.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click();
  const entries = unzipSync(await readFile(await (await download).path()));
  const file = (path: string) => strFromU8(entries[path] ?? new Uint8Array());
  const fittings = file('04_okucia/lista_okuc.csv');
  const sockets = fittings.split(/\r?\n/).find((row) => row.includes(';wspornik-drazka-koncowy-30x15;'));
  expect(sockets?.split(';')[5]).toBe('8');
  expect(file('07_projekt/projekt.json')).toContain('"arrangement": "both"');
  expect(file('07_projekt/projekt.json')).toContain('"garmentDepth": 540');
  expect(strFromU8(entries['06_montaz/instrukcja_montazu.pdf']?.slice(0, 5) ?? new Uint8Array())).toBe('%PDF-');
});
