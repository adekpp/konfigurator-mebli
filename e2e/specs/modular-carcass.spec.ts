import { expect, test } from '@playwright/test';

test('buduje dwie bryły z nadstawkami i zachowuje przypisanie drzwi oraz wnętrza do korpusów', async ({
  page,
}, testInfo) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const module = page.getByLabel('Edytowany korpus');
  const choose = (label: string) => module.selectOption({ label });
  async function number(label: string, value: string) {
    const input = inspector.getByRole('spinbutton', { name: label, exact: true });
    await input.fill(value);
    await input.press('Enter');
  }
  await number('Szerokość', '1800');
  await number('Wysokość', '2400');
  await inspector.getByRole('button', { name: 'Dodaj bryłę z prawej' }).click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2 · korpus dolny');
  await inspector.getByRole('button', { name: 'Dodaj nadstawkę' }).click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2-K2 · nadstawka');
  await choose('SZ1-B2 · korpus dolny');
  await number('Wysokość poziomu · udział', '2');
  await choose('SZ1-B1 · korpus dolny');
  await inspector.getByLabel('Szerokość bryły · sposób podziału').selectOption('mm');
  await number('Szerokość bryły', '1900');
  await expect(inspector.getByRole('alert')).toContainText('przekracza dostępną');
  await number('Szerokość bryły', '800');
  await inspector.getByRole('button', { name: 'Dodaj nadstawkę' }).click();
  await inspector.getByLabel('Wysokość poziomu · sposób podziału').selectOption('mm');
  await number('Wysokość poziomu', '600');
  await choose('SZ1-B2-K2 · nadstawka');
  await expect(inspector.getByText('SZ1-B2-K2 · 1000 mm × 800 mm')).toBeVisible();
  await steps.getByRole('button', { name: 'Wnętrze' }).click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const cells = editor.getByRole('button', { name: /^Komora / });
  await cells.first().click();
  await inspector.getByRole('button', { name: 'Półki stałe' }).click();
  await expect(cells).toHaveCount(2);
  await expect(editor.getByRole('slider')).toHaveAccessibleName('SZ1-B2-K2-K1-PS1');
  await choose('SZ1-B2 · korpus dolny');
  await expect(cells).toHaveCount(1);
  await cells.first().click();
  await inspector.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');
  await choose('SZ1-B1 · korpus dolny');
  await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne' }).click();
  await choose('SZ1-B2-K2 · nadstawka');
  await inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne' }).click();
  await inspector.getByLabel('Liczba skrzydeł').selectOption('2');
  await inspector.getByRole('button', { name: 'Usuń drzwi z tego korpusu' }).click();
  await expect(inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne' })).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(inspector.getByLabel('Liczba skrzydeł')).toHaveValue('2');
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  await expect(inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne' })).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await choose('SZ1-B1 · korpus dolny');
  await expect(inspector.getByLabel('Liczba skrzydeł')).toHaveValue('auto');
  await choose('SZ1-B1-K2 · nadstawka');
  await expect(inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne' })).toBeVisible();

  await modes.getByRole('button', { name: 'Przód', exact: true }).click();
  const view = page.locator('#project-viewport svg[role="img"]');
  await expect(view.locator('[data-layer="MODULES"] text')).toHaveText(['SZ1-B1', 'SZ1-B1-K2', 'SZ1-B2', 'SZ1-B2-K2']);
  await expect(view.locator('[data-layer="DIMENSIONS"] text')).toHaveText([
    '1800',
    '2400',
    '800',
    '1800',
    '600',
    '1000',
    '1600',
    '800',
  ]);
  await expect(view.locator('[data-layer="FITTINGS"] line')).toHaveCount(1);
  await expect(view.locator('[data-layer="INTERIOR"] rect')).toHaveCount(0);
  await expect(view.locator('[data-layer="DOORS_FRONT"] rect')).toHaveCount(2);
  await testInfo.attach('Układ 2 × 2', { body: await view.screenshot(), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Pokaż drzwi' }).click();
  await expect(view.locator('[data-layer="INTERIOR"] rect')).toHaveCount(1);
  await modes.getByRole('button', { name: '3D', exact: true }).click();
  await page.getByRole('combobox', { name: 'Element modelu' }).selectOption({ label: 'SZ1-B2-K2-K1-PS1' });
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2-K2 · nadstawka');
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await expect(module.locator('option')).toHaveCount(4);
  await choose('SZ1-B2-K2 · nadstawka');
  await steps.getByRole('button', { name: 'Wnętrze' }).click();
  await expect(cells).toHaveCount(2);
});
