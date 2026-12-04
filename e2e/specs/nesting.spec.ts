import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('pokazuje arkusze obu materiałów, pobiera etykiety i przelicza rozkrój po zmianie profilu', async ({ page }) => {
  const pdfWorkers: string[] = [];
  page.on('worker', (worker) => {
    if (worker.url().includes('export.worker-')) pdfWorkers.push(worker.url());
  });
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Orientacyjny rozkrój' });
  const material = preview.getByRole('combobox', { name: 'Materiał arkusza' });
  await expect(material.locator('option')).toHaveCount(2);
  await material.selectOption({ index: 1 });
  await expect(preview.getByRole('img')).toBeVisible();
  await material.selectOption({ index: 0 });
  const sheets = preview.getByRole('combobox', { name: 'Numer arkusza' });
  await sheets.selectOption({ index: 1 });
  await expect(preview.getByRole('img')).toBeVisible();

  const labels = page.getByRole('button', { name: 'Pobierz etykiety PDF' });
  expect(pdfWorkers).toHaveLength(0);
  const downloaded = page.waitForEvent('download');
  await labels.click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toMatch(/etykiety.*\.pdf$/);
  expect((await readFile(await file.path())).subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdfWorkers).toHaveLength(1);

  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByLabel('Szerokość arkusza').fill('350');
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(preview).toContainText(/nieumieszczone/i);
  await expect(labels).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(material.locator('option')).toHaveCount(2);
  await expect(preview).not.toContainText(/nieumieszczone/i);
  await expect(labels).toBeEnabled();
});
