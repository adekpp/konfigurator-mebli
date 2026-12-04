import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

test('otwiera R2, zmienia szerokość prawej bryły i pobiera komplet części z obu kolumn', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r2');
  const width = page.getByRole('spinbutton', { name: 'Szerokość', exact: true });
  await expect(width).toHaveValue('1950');
  await width.fill('1952');
  await width.press('Enter');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  await steps.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const entries = unzipSync(await readFile(await download.path()));
  function content(path: string) {
    const bytes = entries[path];
    if (!bytes?.length) throw Error(`Brak ${path}`);
    return bytes;
  }
  const file = JSON.parse(strFromU8(content('07_projekt/projekt.json')));
  expect(file.project.units[0].dims.w).toBe(1952);
  const orders = Object.entries(entries)
    .filter(([path]) => path.startsWith('01_hurtownia_plyt/') && path.endsWith('.csv'))
    .map(([, bytes]) => strFromU8(bytes))
    .join('\n');
  expect(orders).toContain('SZ1-B2-K2-WG');
  expect(orders).toContain('SZ1-B1-SF2-DP.2');
  expect(orders).toContain(';866;647;4;');
  const bom = strFromU8(content('04_okucia/lista_okuc.csv'));
  expect(bom.split('\r\n').find((row) => row.includes('PK-0-H45-500'))).toContain(';2;2;kpl;');
  expect(bom.split('\r\n').find((row) => row.includes('079659'))).toContain(';20;100;kpl;');
  expect(strFromU8(content('06_montaz/instrukcja_montazu.pdf').slice(0, 5))).toBe('%PDF-');
});
