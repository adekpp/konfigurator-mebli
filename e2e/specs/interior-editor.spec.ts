import { expect, test } from '@playwright/test';

test('odtwarza wysokość katalogowej podpory po wyczyszczeniu ręcznej osi drążka', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Wnętrze' }).click();
  await page
    .getByRole('region', { name: 'Edytor wnętrza' })
    .getByRole('button', { name: /^Komora / })
    .first()
    .click();
  await page.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');
  const axis = page.getByLabel('Oś drążka poniżej stropu');
  await expect(axis).toHaveValue('56');
  await axis.fill('41');
  await axis.press('Enter');
  await nav.getByRole('button', { name: 'Podsumowanie' }).click();
  await expect(page.getByText(/podpora środkowa wymaga osi 56\s+mm/).first()).toBeVisible();
  await nav.getByRole('button', { name: 'Wnętrze' }).click();
  await page
    .getByRole('region', { name: 'Edytor wnętrza' })
    .getByRole('button', { name: /^Komora / })
    .first()
    .click();
  await axis.fill('');
  await axis.press('Enter');
  await expect(axis).toHaveValue('56');
});

for (const { width, columns } of [
  { width: 1600, columns: 2 },
  { width: 2400, columns: 3 },
]) {
  test(`składa wnętrze R1 z pustej szafy o szerokości ${width} mm`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Wzorzec szafy').selectOption('empty');
    const dimension = page.getByRole('spinbutton', { name: 'Szerokość' });
    await dimension.fill(String(width));
    await dimension.press('Enter');
    const steps = page.getByRole('navigation', { name: 'Kroki' });
    await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
    await page.getByRole('button', { name: 'Dodaj drzwi przesuwne', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Liczba skrzydeł' }).locator('option:checked')).toHaveText(
      `Automatycznie (${columns})`,
    );
    await steps.getByRole('button', { name: 'Wnętrze' }).click();
    const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
    const cells = editor.getByRole('button', { name: /^Komora / });
    const dividers = editor.getByRole('slider');
    const inspector = page.getByRole('complementary', { name: 'Inspektor' });
    await expect(cells).toHaveCount(1);
    await cells.first().click();
    await inspector.getByLabel('Liczba części').selectOption(String(columns));
    await inspector.getByRole('button', { name: 'Przegrody pionowe' }).click();
    await expect(cells).toHaveCount(columns);
    for (let i = 0; i < columns - 1; i++) {
      await dividers.nth(i).click();
      const anchor = editor.getByRole('button', { name: `Przypnij do zakładki ${i + 1}` });
      await anchor.click();
      await expect(anchor).toHaveAttribute('aria-pressed', 'true');
    }

    await cells.first().click();
    await inspector.getByLabel('Liczba części').selectOption('2');
    await inspector.getByRole('button', { name: 'Półki stałe' }).click();
    await dividers.nth(columns - 1).dblclick();
    const position = editor.getByLabel('Oś od dołu (mm)');
    await expect(position).toBeFocused();
    await position.fill('2164-360-9');
    await position.press('Enter');
    await expect(position).toHaveValue('1795');
    await cells.nth(1).click();
    await expect(inspector.getByText('360 mm', { exact: false })).toBeVisible();
    const keepHeight = inspector.getByLabel('Zachowaj wysokość komory');
    await keepHeight.check();
    await keepHeight.uncheck();
    await expect(inspector.getByText('360 mm', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
    await expect(keepHeight).toBeChecked();
    await cells.first().click();
    await inspector.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');

    await cells.nth(2).click();
    await inspector.getByLabel('Liczba części').selectOption('5');
    await inspector.getByRole('button', { name: 'Półki ruchome' }).click();
    if (columns === 3) {
      await cells.last().click();
      await inspector.getByLabel('Liczba części').selectOption('2');
      await inspector.getByRole('button', { name: 'Półki stałe' }).click();
      for (const cell of [cells.nth(7), cells.nth(8)]) {
        await cell.click();
        await inspector.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');
      }
    }
    await expect(editor.locator('.interior-rail')).toHaveCount(columns === 2 ? 1 : 3);
    await expect(dividers).toHaveCount(columns === 2 ? 6 : 8);

    const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
    await dividers.nth(columns - 1).click();
    const label = await dividers.nth(columns - 1).getAttribute('aria-label');
    await modes.getByRole('button', { name: '3D', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Element modelu' }).locator('option:checked')).toHaveText(
      label ?? '',
    );
  });
}

test('przeciąga i scala podział, cofając każdą zakończoną zmianę osobno', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: 'Wnętrze' }).click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const cells = editor.getByRole('button', { name: /^Komora / });
  const divider = editor.getByRole('slider');
  await cells.first().click();
  await page.getByRole('button', { name: 'Półki ruchome' }).click();
  await expect(cells).toHaveCount(2);
  const before = Number(await divider.getAttribute('aria-valuenow'));
  const handle = await divider.boundingBox();
  if (!handle) throw new Error('Dzielnik musi być widoczny');
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.keyboard.down('Alt');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 40, { steps: 6 });
  await expect.poll(async () => Number(await divider.getAttribute('aria-valuenow'))).toBeGreaterThan(before);
  await page.mouse.up();
  await page.keyboard.up('Alt');
  const undo = page.getByRole('button', { name: 'Cofnij', exact: true });
  await undo.click();
  await expect(divider).toHaveAttribute('aria-valuenow', String(before));
  await divider.press('ArrowUp');
  await expect(divider).toHaveAttribute('aria-valuenow', String(before + 1));
  await divider.press('Shift+ArrowDown');
  await expect(divider).toHaveAttribute('aria-valuenow', String(before - 31));
  await page.getByRole('button', { name: 'Scal sąsiednie komory' }).click();
  await expect(cells).toHaveCount(1);
  await undo.click();
  await expect(cells).toHaveCount(2);
});
