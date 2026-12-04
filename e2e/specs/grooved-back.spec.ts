import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('zamawia cztery wpusty i pobiera karty z położeniem rowków oraz instrukcję wsunięcia HDF', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r1a');
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Plecy', exact: true }).selectOption('groove');
  const inset = page.getByRole('spinbutton', { name: 'Od tylnej krawędzi do wpustu' });
  await inset.fill('12');
  await inset.press('Enter');
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Plecy', exact: true })).toHaveValue('groove');
  await expect(inset).toHaveValue('12');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Eksport', exact: true }).click();
  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Hurtownia wykonuje wpusty pod plecy' }).check();
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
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
  const orders = Object.entries(entries)
    .filter(([name]) => name.startsWith('01_hurtownia_plyt/') && name.endsWith('.csv'))
    .map(([, data]) => strFromU8(data))
    .join('\n');
  expect(orders).toContain('bliższa ścianka 12 mm od D2');
  expect(orders).toContain(';2174;1574;');
  expect(strFromU8(entry('04_okucia/lista_okuc.csv'))).not.toContain('gwozdz-1.2x16');
  async function pdfText(file: string) {
    const task = getDocument({ data: entry(file), useSystemFonts: true });
    const doc = await task.promise;
    try {
      const pages = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const text = await (await doc.getPage(n)).getTextContent();
        pages.push(text.items.map((i) => ('str' in i ? i.str : '')).join(' '));
      }
      return pages.join(' ').replace(/\s+/gu, ' ');
    } finally {
      await task.destroy();
    }
  }
  expect(await pdfText('05_wiercenie/karty_wiercen.pdf')).toContain('Wykonanie: hurtownia');
  const manual = await pdfText('06_montaz/instrukcja_montazu.pdf');
  expect(manual).toContain('Wsuń plecy');
  expect(manual).not.toContain('Przybij plecy');
});
