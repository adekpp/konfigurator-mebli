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

test('otwiera model okucia z listy, zmienia kadr klawiaturą i wraca do wybranej pozycji', async ({ page }) => {
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  await steps.getByRole('button', { name: 'Okucia', exact: true }).click();
  const list = page.getByRole('region', { name: 'Lista okuć' });
  await expect(list.getByRole('button', { name: /Obejrzyj w 3D.*zestaw okuć jednego skrzydła/ })).toHaveCount(0);
  const confirmat = list.getByRole('button', { name: /Obejrzyj w 3D.*konfirmat 7×50/ });
  await confirmat.click();

  const dialog = page.getByRole('dialog', { name: /konfirmat 7×50/ });
  const canvas = dialog.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect
    .poll(() => canvas.evaluate((surface) => surface instanceof HTMLCanvasElement && !!surface.getContext('webgl2')))
    .toBe(true);
  const before = await canvas.screenshot();
  const side = dialog.getByRole('button', { name: 'Z boku' });
  await side.press('Enter');
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(confirmat).toBeFocused();

  await steps.getByRole('button', { name: 'Wymiary i korpus' }).click();
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Złącza korpusu' }).selectOption('minifix-15-m200');
  await page.setViewportSize({ width: 390, height: 720 });
  await steps.getByRole('button', { name: 'Okucia', exact: true }).click();
  const cam = list.getByRole('button', { name: /Obejrzyj w 3D.*Mimośród Häfele Minifix 15 do płyty od 18 mm/ });
  await cam.click();
  const camDialog = page.getByRole('dialog', { name: /Mimośród Häfele Minifix 15 do płyty od 18 mm/ });
  await expect(camDialog).toContainText('262.26.034');
  await expect(camDialog.locator('canvas')).toBeVisible();
  await expect.poll(() => camDialog.evaluate((el) => el.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
  await camDialog.getByRole('button', { name: 'Zamknij model 3D' }).click();
  await expect(cam).toBeFocused();
});
