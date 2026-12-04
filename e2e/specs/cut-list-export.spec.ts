import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('pobiera rzeczywistą listę formatek i stosuje profil hurtowni', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  await expect(inspector.getByRole('heading', { name: 'Zamówienie i montaż' })).toBeVisible();

  const csvDownload = page.waitForEvent('download');
  await inspector.getByRole('button', { name: 'Pobierz CSV' }).click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toMatch(/^lista-formatek-\d{4}-\d{2}-\d{2}\.csv$/);
  const bytes = await readFile(await csv.path());
  expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(bytes.toString('utf8')).toContain('SZ1-BL, SZ1-BP');
  expect(bytes.toString('utf8')).toContain('1564;647');

  const xlsxDownload = page.waitForEvent('download');
  await inspector.getByRole('button', { name: 'Pobierz XLSX' }).click();
  const xlsx = await xlsxDownload;
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);
  expect((await readFile(await xlsx.path())).subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 3, 4]));

  const scope = inspector.getByRole('combobox', { name: 'Zakres zamówienia płyt' });
  for (const value of ['carcass', 'fronts']) {
    await scope.selectOption(value);
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      inspector.getByRole('button', { name: 'Pobierz CSV' }).click(),
    ]);
    const content = await readFile(await file.path(), 'utf8');
    if (value === 'carcass') {
      expect(file.suggestedFilename()).toContain('lista-formatek-korpus-');
      expect(content).toContain('SZ1-BL');
      expect(content).not.toContain('SZ1-SK1-WP');
    } else {
      expect(file.suggestedFilename()).toContain('lista-formatek-fronty-');
      expect(content).toContain('SZ1-SK1-WP');
      expect(content).not.toContain('SZ1-BL');
    }
  }

  await inspector.getByText('Ustawienia hurtowni', { exact: true }).click();
  await inspector.getByLabel('Krótszy bok').fill('110');
  await inspector.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(inspector.getByRole('button', { name: 'Pobierz CSV' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(inspector.getByRole('button', { name: 'Pobierz CSV' })).toBeEnabled();
});
