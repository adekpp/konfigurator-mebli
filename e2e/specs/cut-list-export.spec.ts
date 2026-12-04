import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('pobiera rzeczywist? list? formatek i stosuje profil hurtowni', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  await expect(inspector.getByRole('heading', { name: 'Eksport' })).toBeVisible();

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

  await inspector.getByLabel('Kr?tszy bok').fill('110');
  await inspector.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(inspector.getByRole('button', { name: 'Pobierz CSV' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(inspector.getByRole('button', { name: 'Pobierz CSV' })).toBeEnabled();
});
