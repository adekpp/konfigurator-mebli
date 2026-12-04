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
  await inspector.getByRole('spinbutton', { name: 'Wysokość nadstawki' }).fill('800');
  await inspector.getByRole('button', { name: /^Zachowaj wysokość szafy/ }).click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2-K2 · nadstawka');
  await choose('SZ1-B1 · korpus dolny');
  await inspector.getByLabel('Szerokość bryły · sposób podziału').selectOption('mm');
  await number('Szerokość bryły', '1900');
  await expect(inspector.getByRole('alert')).toContainText('przekracza dostępną');
  await number('Szerokość bryły', '800');
  await inspector.getByRole('button', { name: 'Dodaj nadstawkę' }).click();
  await inspector.getByRole('spinbutton', { name: 'Wysokość nadstawki' }).fill('600');
  await inspector.getByRole('button', { name: /^Zachowaj wysokość szafy/ }).click();
  await choose('SZ1-B2-K2 · nadstawka');
  await expect(inspector.getByText('SZ1-B2-K2 · 1000 mm × 800 mm')).toBeVisible();
  await steps.getByRole('button', { name: 'Wnętrze' }).click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const drawing = editor.getByLabel('Schemat komór');
  const topRight = drawing.getByLabel('SZ1-B2-K2', { exact: true });
  const bottomRight = drawing.getByLabel('SZ1-B2', { exact: true });
  const upperCells = topRight.getByRole('button', { name: /^Komora / });
  await expect(drawing.getByRole('button', { name: /^Komora / })).toHaveCount(4);
  await upperCells.first().click();
  await inspector.getByRole('button', { name: 'Półki stałe' }).click();
  await expect(upperCells).toHaveCount(2);
  await expect(topRight.getByRole('slider')).toHaveAccessibleName('SZ1-B2-K2-K1-PS1');
  await bottomRight.getByRole('button', { name: /^Komora / }).click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2 · korpus dolny');
  await inspector.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');
  await expect(drawing.getByRole('button', { name: /^Komora / })).toHaveCount(5);
  await testInfo.attach('Wspólny schemat wnętrza 2 × 2', {
    body: await drawing.screenshot(),
    contentType: 'image/png',
  });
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
  await view.getByText('SZ1-B2', { exact: true }).click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2 · korpus dolny');
  await expect(view.locator('[data-layer="ACTIVE_MODULE"] rect')).toHaveAttribute('height', '1600');
  await modes.getByRole('button', { name: '3D', exact: true }).click();
  await page.getByRole('combobox', { name: 'Element modelu' }).selectOption({ label: 'SZ1-B2-K2-K1-PS1' });
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2-K2 · nadstawka');
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await expect(module.locator('option')).toHaveCount(4);
  await choose('SZ1-B2-K2 · nadstawka');
  await steps.getByRole('button', { name: 'Wnętrze' }).click();
  await expect(upperCells).toHaveCount(2);
});

test('powiększa R2 o nadstawkę, po jej usunięciu wraca do poprzedniego poziomu i zachowuje wyposażenie', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r2');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const module = page.getByLabel('Edytowany korpus');
  const total = inspector.getByRole('spinbutton', { name: 'Wysokość', exact: true });
  const add = inspector.getByRole('button', { name: 'Dodaj nadstawkę' });
  const height = inspector.getByRole('spinbutton', { name: 'Wysokość nadstawki' });
  const keep = inspector.getByRole('button', { name: /^Zachowaj wysokość szafy/ });
  const grow = inspector.getByRole('button', { name: /^Powiększ szafę/ });
  const remove = inspector.getByRole('button', { name: /^Usuń nadstawkę/ });
  await module.selectOption({ label: 'SZ1-B2 · korpus dolny' });
  await add.click();
  await expect(height).toHaveValue('400');
  await height.fill('0');
  await expect(keep).toBeDisabled();
  await expect(grow).toBeDisabled();
  await inspector.getByRole('button', { name: 'Anuluj' }).click();
  await expect(module.locator('option')).toHaveCount(4);
  await expect(total).toHaveValue('2400');

  await add.click();
  await height.fill('300');
  await expect(keep).toContainText('2400 mm');
  await expect(grow).toContainText('2700 mm');
  await grow.click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2-K3 · nadstawka');
  await expect(module.locator('option')).toHaveCount(5);
  await expect(total).toHaveValue('2700');
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await module.selectOption({ label: 'SZ1-B2-K3 · nadstawka' });
  await remove.click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2-K2 · nadstawka');
  await expect(total).toHaveValue('2400');
  await steps.getByRole('button', { name: 'Wnętrze' }).click();
  const drawing = page.getByLabel('Schemat komór');
  await expect(drawing.getByLabel('SZ1-B2-K3', { exact: true })).toHaveCount(0);
  const upper = drawing.getByLabel('SZ1-B2-K2', { exact: true });
  await expect(upper.getByRole('button', { name: /^Komora / })).toHaveCount(2);
  await upper.getByRole('button', { name: /^Komora 1 / }).click();
  await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await expect(inspector.getByLabel('Liczba skrzydeł')).toHaveValue('2');
  await steps.getByRole('button', { name: 'Wymiary i korpus' }).click();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(total).toHaveValue('2700');
  await expect(module.locator('option')).toHaveCount(5);
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  await expect(module.locator('option')).toHaveCount(4);
  await expect(total).toHaveValue('2400');

  await module.selectOption({ label: 'SZ1-B2 · korpus dolny' });
  await remove.click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B2 · korpus dolny');
  await expect(module.locator('option')).toHaveCount(3);
  await expect(remove).toHaveCount(0);
  await steps.getByRole('button', { name: 'Wnętrze' }).click();
  await expect(upper).toHaveCount(0);
  await drawing
    .getByLabel('SZ1-B2', { exact: true })
    .getByRole('button', { name: /^Komora / })
    .click();
  await expect(inspector.getByRole('combobox', { name: 'Drążek', exact: true })).toHaveValue('drazek-owalny-30x15');
  await drawing
    .getByLabel('SZ1-B1-K2', { exact: true })
    .getByRole('button', { name: /^Komora / })
    .click();
  await expect(module.locator('option:checked')).toHaveText('SZ1-B1-K2 · nadstawka');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(upper.getByRole('slider')).toHaveAccessibleName('SZ1-B2-K2-K1-PS1');
  await upper.getByRole('button', { name: /^Komora 1 / }).click();
  await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await expect(inspector.getByLabel('Liczba skrzydeł')).toHaveValue('2');
});

test('pozwala wydzielić nadstawkę w pomierzonej wnęce R4 i zachowuje jej wysokość', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r4');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  await steps.getByRole('button', { name: 'Wymiary i korpus' }).click();
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const module = page.getByLabel('Edytowany korpus');
  const initialModules = await module.locator('option').allTextContents();
  await inspector.getByRole('button', { name: 'Dodaj nadstawkę' }).click();
  const grow = inspector.getByRole('button', { name: /^Powiększ szafę/ });
  await expect(grow).toBeDisabled();
  await expect(grow).toHaveAccessibleDescription(/wnęk/i);
  const keep = inspector.getByRole('button', { name: /^Zachowaj wysokość szafy/ });
  await expect(keep).toContainText('2390 mm');
  await keep.click();
  await expect(module.locator('option')).toHaveCount(initialModules.length + 1);
  await inspector.getByRole('button', { name: /^Usuń nadstawkę/ }).click();
  await expect(module.locator('option')).toHaveText(initialModules);
  await steps.getByRole('button', { name: 'Wnęka', exact: true }).click();
  await expect(page.getByText(/Korpusy łącznie 2300 × 2390 × 635/)).toBeVisible();
});
