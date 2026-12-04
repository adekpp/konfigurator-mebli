import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

test('pobiera listę bieżącej szafy z kroków Okucia i Eksport', async ({ page }) => {
  const spreadsheetWorkers: string[] = [];
  page.on('worker', (worker) => {
    if (worker.url().includes('xlsx.worker-')) spreadsheetWorkers.push(worker.url());
  });
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  await steps.getByRole('button', { name: 'Okucia', exact: true }).click();
  const list = page.getByRole('region', { name: 'Lista okuć' });
  const kit = list.getByRole('listitem').filter({ hasText: 'Sevroll Gemini 18 — zestaw okuć jednego skrzydła' });
  await expect(kit).toContainText('2 kpl');
  await expect(kit).toContainText(/weryfikacji/i);
  const [csv] = await Promise.all([
    page.waitForEvent('download'),
    list.getByRole('button', { name: 'Okucia CSV' }).click(),
  ]);
  expect(csv.suggestedFilename()).toBe('lista_okuc.csv');
  const rows = (await readFile(await csv.path(), 'utf8')).split('\r\n');
  expect(rows.find((row) => row.includes(';wkret-konfirmat-7x50;'))).toContain(';40;40;szt;');
  expect(rows.find((row) => row.includes(';rura-drazka-owalna-30x15;'))).toContain(';0,77;0,77;mb;');
  expect(spreadsheetWorkers).toHaveLength(0);

  await steps.getByRole('button', { name: 'Wymiary i korpus' }).click();
  await page.getByLabel('Wzorzec szafy').selectOption('r1b');
  await steps.getByRole('button', { name: 'Okucia', exact: true }).click();
  await expect(kit).toContainText('3 kpl');
  await steps.getByRole('button', { name: 'Eksport', exact: true }).click();
  const xlsxButton = list.getByRole('button', { name: 'Okucia XLSX' });
  const [xlsx] = await Promise.all([page.waitForEvent('download'), xlsxButton.click()]);
  expect(xlsx.suggestedFilename()).toBe('lista_okuc.xlsx');
  const archive = unzipSync(await readFile(await xlsx.path()));
  const strings = archive['xl/sharedStrings.xml'];
  const sheet = archive['xl/worksheets/sheet1.xml'];
  if (!strings || !sheet) throw new Error('Niepełny skoroszyt listy okuć.');
  expect(strFromU8(strings)).toContain('wkret-konfirmat-7x50');
  expect(strFromU8(sheet)).toContain('<v>2.337</v>');
  expect(spreadsheetWorkers).toHaveLength(1);

  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByLabel('Krótszy bok').fill('110');
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(xlsxButton).toBeDisabled();
  await expect(list.getByRole('button', { name: 'Okucia CSV' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(xlsxButton).toBeEnabled();
});
