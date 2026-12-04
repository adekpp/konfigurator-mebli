import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import r1a from '../../fixtures/projects/R1a-szafa-przesuwna-2s.json' with { type: 'json' };

async function downloadFile(page: Page, button: Locator, name: string) {
  await expect(button).toBeEnabled();
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  expect(file.suggestedFilename()).toBe(name);
  return readFile(await file.path());
}

test('pobiera zamówienie i listę cięć dla obu szaf oraz blokuje dokumenty po błędzie projektu', async ({ page }) => {
  await page.goto('/');
  const fixture = structuredClone(r1a);
  const first = fixture.project.units[0];
  if (!first) throw new Error('Brak szafy w projekcie wzorcowym R1a.');
  // Każda szafa i jej elementy mają własne identyfikatory, także w odwołaniach do poziomu drzwi.
  const second: typeof first = JSON.parse(
    JSON.stringify(first).replace(/"n(\d+)"/g, (_, n) => `"n${Number(n) + 100}"`),
  );
  second.code = 'SZ2';
  second.dims.h = 2250;
  fixture.project.units.push(second);
  fixture.project.nextId += 100;
  await page.getByRole('button', { name: 'Udostępnij' }).click();
  const dialog = page.getByRole('dialog', { name: 'Projekt' });
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'dwie-szafy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await dialog.getByRole('button', { name: 'Otwórz kopię' }).click();

  const steps = page.getByRole('navigation', { name: 'Kroki' });
  await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  const files = page.getByRole('region', { name: 'Dokumenty drzwi przesuwnych' });
  const csvButton = files.getByRole('button', { name: 'Zamówienie CSV' });
  const pdfButton = files.getByRole('button', { name: 'Zamówienie PDF' });
  const xlsxButton = files.getByRole('button', { name: 'Lista cięć XLSX' });
  await expect(files).toContainText('SZ1 · światło 1564');
  await expect(files).toContainText('SZ2 · światło 1564 × 2114');
  const warnings = files.locator('summary').filter({ hasText: 'Do sprawdzenia przed zamówieniem' });
  await warnings.click();
  await expect(files.locator('details[open] li').first()).toBeVisible();
  const csv = (await downloadFile(page, csvButton, 'a_zamowienie_na_wymiar.csv')).toString('utf8');
  expect(csv).toContain('SZ1');
  expect(csv).toContain('SZ2');
  expect(csv).toContain('1564');
  const pdf = await downloadFile(page, pdfButton, 'a_zamowienie_na_wymiar.pdf');
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  await steps.getByRole('button', { name: 'Eksport', exact: true }).click();
  const xlsx = unzipSync(await downloadFile(page, xlsxButton, 'b_profile_tory_wypelnienia.xlsx'));
  const strings = xlsx['xl/sharedStrings.xml'];
  const workbook = xlsx['xl/workbook.xml'];
  if (!strings || !workbook) throw new Error('Brak danych listy cięć XLSX.');
  expect(strFromU8(strings)).toContain('SZ1');
  expect(strFromU8(strings)).toContain('SZ2');
  expect(strFromU8(workbook)).toContain('Rozkrój 1D');
  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByLabel('Krótszy bok').fill('110');
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(csvButton).toBeDisabled();
  await expect(pdfButton).toBeDisabled();
  await expect(xlsxButton).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(xlsxButton).toBeEnabled();
});

test('udostępnia dokumenty po dodaniu drzwi do pustej szafy', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Drzwi przesuwne' }).click();
  const files = page.getByRole('region', { name: 'Dokumenty drzwi przesuwnych' });
  await expect(files).toContainText('Projekt nie zawiera drzwi przesuwnych.');
  await expect(files.getByRole('button', { name: 'Zamówienie PDF' })).toBeDisabled();
  await page.getByRole('button', { name: 'Dodaj drzwi przesuwne' }).click();
  await expect(files.getByRole('button', { name: 'Zamówienie PDF' })).toBeEnabled();
  await expect(files).toContainText('2 skrzydła');
});
