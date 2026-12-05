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

test('wyszukuje front komody po serii producenta i eksportuje go z osobnym obrzeżem', async ({ page }) => {
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const materials = async () => {
    await steps.getByRole('button', { name: 'Materiały', exact: true }).click();
    await inspector.getByRole('combobox', { name: 'Elementy' }).selectOption('fronts');
  };
  const search = inspector.getByRole('searchbox', { name: 'Szukaj dekoru' });
  const front = inspector.getByRole('button', { name: /EGGER.*PerfectSense Premium Matt.*U999 PM.*19 mm/ });

  await materials();
  await search.fill('PerfectSense');
  await expect(front).toHaveCount(0);

  await steps.getByRole('button', { name: 'Wymiary i korpus', exact: true }).click();
  await inspector.getByRole('combobox', { name: /^Wzorzec / }).selectOption('r6');
  await materials();
  await search.fill('PerfectSense');
  await front.click();
  await expect(front).toHaveAttribute('aria-pressed', 'true');
  await expect(inspector.getByText('Do potwierdzenia', { exact: true })).toBeVisible();
  await expect(inspector.getByRole('link', { name: 'Źródło danych o płycie' })).toHaveAttribute(
    'href',
    'https://www.egger.com/pl/meble-i-aranzacja-wnetrz/dekory/U999_PM?country=PL',
  );

  const frontEdge = inspector.getByRole('combobox', { name: 'Obrzeże frontów' });
  await expect(frontEdge).toHaveValue('');
  await frontEdge.selectOption('egger-abs-u999-pm-23x1');
  const rows = await downloadCutList(page);
  const frontRow = partRow(rows, 'KM1-SF4-FZ');
  expect(frontRow[4]).toContain('U999 PM/ST9');
  expect(frontRow[5]).toBe('19');
  expect(frontRow.slice(10, 14)).toEqual(Array(4).fill('egger-abs-u999-pm-23x1'));
  expect(frontRow[18]).toContain('Lico B przeznacz na widoczną stronę frontu.');
  expect(partRow(rows, 'KM1-BL')[10]).toBe('abs-22x0.8-bialy');
});

test('nie proponuje płyty korpusu, gdy jej grubość nie pasuje do drzwi przesuwnych', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Materiały' }).click();
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  await inspector.getByRole('button', { name: /Szary jasny.*25 mm/ }).click();
  await inspector.getByRole('combobox', { name: 'Elementy' }).selectOption('fronts');
  await expect(inspector.getByText('Płyta korpusu nie pasuje do systemu frontów.', { exact: false })).toBeVisible();
  await expect(inspector.getByRole('button', { name: 'Użyj materiału korpusu' })).toHaveCount(0);
  await expect(inspector.getByRole('button', { name: /biały \(uni\).*18 mm/ })).toHaveAttribute('aria-pressed', 'true');
});
