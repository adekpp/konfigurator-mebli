import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('zamawia mimośrody, trzpienie i kołki oraz pobiera odpowiadające im instrukcję i karty', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r1a');
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  const select = page.getByRole('combobox', { name: 'Złącza korpusu' });
  await select.selectOption('minifix-15-m200');
  await page.getByRole('combobox', { name: 'Plecy', exact: true }).selectOption('groove');
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  await expect(select).toHaveValue('minifix-15-m200');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const entries = unzipSync(await readFile(await file.path()));
  function entry(name: string) {
    const data = entries[name];
    if (!data?.length) throw Error(`Brak ${name}`);
    return data;
  }
  const bill = strFromU8(entry('04_okucia/lista_okuc.csv'));
  for (const sku of ['262.26.034', '262.28.624', 'Q6324']) expect(bill).toContain(sku);
  async function pdfText(file: string) {
    const task = getDocument({ data: entry(file), useSystemFonts: true });
    try {
      const pdf = await task.promise;
      const pages = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const text = await (await pdf.getPage(n)).getTextContent();
        pages.push(text.items.map((i) => ('str' in i ? i.str : '')).join(' '));
      }
      return pages.join(' ').replace(/\s+/gu, ' ');
    } finally {
      await task.destroy();
    }
  }
  const cards = await pdfText('05_wiercenie/karty_wiercen.pdf');
  for (const op of ['Puszka Minifix 15', 'Pilot trzpienia M200', 'Kołek ustalający']) expect(cards).toContain(op);
  const manual = await pdfText('06_montaz/instrukcja_montazu.pdf');
  expect(manual).toContain('Osadź trzpienie i kołki');
  expect(manual).toContain('Wsuń plecy');
  expect(manual).toContain('SW4');
});
