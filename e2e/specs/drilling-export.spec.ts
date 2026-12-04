import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

async function firstPageText(page: Page, button: Locator, filename: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  expect(file.suggestedFilename()).toBe(filename);
  const bytes = await readFile(await file.path());
  const pdf = getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: false });
  try {
    const doc = await pdf.promise;
    const content = await (await doc.getPage(1)).getTextContent();
    return content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
  } finally {
    await pdf.destroy();
  }
}

test('pobiera karty i szablony wybranej formatki oraz blokuje eksport po błędzie projektu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const section = page.getByRole('region', { name: 'Wiercenie', exact: true });
  const parts = section.getByLabel('Formatki do wydruku');
  const cards = section.getByRole('button', { name: 'Karty wierceń PDF' });
  const templates = section.getByRole('button', { name: 'Szablony 1:1 PDF' });
  await parts.selectOption({ label: 'SZ1-BL · Bok' });
  const card = await firstPageText(page, cards, 'karty_wiercen.pdf');
  expect(card).toContain('SZ1-BL');
  const template = await firstPageText(page, templates, 'szablony_1do1.pdf');
  expect(template).toContain('SZ1-BL');
  expect(template).toContain('100');

  await parts.selectOption({ label: 'SZ1-SK1-WP · Wypełnienie skrzydła' });
  await expect(cards).toBeEnabled();
  await expect(templates).toBeDisabled();
  await expect(section).toContainText('Sevroll Gemini 18 wymaga gniazd pod dolne wózki');
  await parts.selectOption('');
  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByLabel('Krótszy bok').fill('110');
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(cards).toBeDisabled();
  await expect(templates).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(templates).toBeEnabled();
});
