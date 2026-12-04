import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

async function downloadCutList(page: Page): Promise<string[][]> {
  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('complementary', { name: 'Inspektor' }).getByRole('button', { name: 'Pobierz CSV' }).click();
  const file = await readFile(await (await download).path(), 'utf8');
  return file.split('\r\n').map((line) => line.split(';'));
}

function partRow(rows: readonly string[][], label: string): string[] {
  const match = rows.find((row) => row[1]?.split(', ').includes(label));
  if (!match) throw new Error(`Brak formatki ${label} w eksporcie.`);
  return match;
}

test('stosuje dekor roli i nadpisanie formatki w geometrii, autozapisie i eksporcie', async ({ page }) => {
  await page.goto('/');
  const initial = await downloadCutList(page);
  expect(partRow(initial, 'SZ1-K1-PS1')[5]).toBe('18');
  expect(partRow(initial, 'SZ1-BL')[4]).toContain('Płyta wiórowa laminowana 18 mm');

  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  const panelView = page.getByRole('region', { name: 'Widok formatki' });
  const selector = panelView.getByRole('combobox', { name: 'Wybrana formatka' });
  const openMaterials = () => steps.getByRole('button', { name: 'Materiały', exact: true }).click();
  const openPanels = () => modes.getByRole('button', { name: 'Formatka', exact: true }).click();

  await openMaterials();
  await inspector.getByRole('combobox', { name: /^Elementy/ }).selectOption('shelves');
  await inspector.getByRole('searchbox', { name: 'Szukaj dekoru' }).fill('U708 ST9');
  const thickShelf = inspector.getByRole('button', { name: /Szary jasny.*25/ });
  await thickShelf.click();
  await expect(thickShelf).toHaveAttribute('aria-pressed', 'true');
  await inspector.getByRole('combobox', { name: /^Obrzeże korpusu i półek/ }).selectOption('egger-abs-u708-st9-43x2');

  await openPanels();
  await selector.selectOption({ label: 'SZ1-K1-PS1' });
  await expect(panelView.getByText('25 mm', { exact: true })).toBeVisible();
  await selector.selectOption({ label: 'SZ1-BL' });

  const material = inspector.getByRole('combobox', { name: /^Materiał formatki/ });
  const grain = inspector.getByRole('combobox', { name: /^Kierunek słojów przy cięciu/ });
  await material.selectOption('egger-h1145-st10-18');
  await grain.selectOption('any');
  await expect(grain).toHaveValue('any');

  const banner = page.getByRole('banner');
  await banner.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(grain).toHaveValue('');
  await expect(material).toHaveValue('egger-h1145-st10-18');
  await banner.getByRole('button', { name: 'Ponów', exact: true }).click();
  await expect(grain).toHaveValue('any');
  await expect(banner.getByRole('status')).toHaveText('Zapisano na tym urządzeniu');

  await page.reload();
  await openMaterials();
  await openPanels();
  await selector.selectOption({ label: 'SZ1-BP' });
  await selector.selectOption({ label: 'SZ1-BL' });
  await expect(material).toHaveValue('egger-h1145-st10-18');
  await expect(grain).toHaveValue('any');

  const edited = await downloadCutList(page);
  const shelfRow = partRow(edited, 'SZ1-K1-PS1');
  expect(shelfRow[4]).toContain('U708 ST9');
  expect(shelfRow[5]).toBe('25');
  const leftSideRow = partRow(edited, 'SZ1-BL');
  expect(leftSideRow[4]).toContain('H1145 ST10');
  expect(leftSideRow[9]).toBe('0');
  expect(partRow(edited, 'SZ1-BP')[4]).toBe(partRow(initial, 'SZ1-BP')[4]);
});
