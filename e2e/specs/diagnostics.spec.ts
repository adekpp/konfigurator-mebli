import { expect, test } from '@playwright/test';

test('podświetla formatkę po najechaniu i przybliża ją w inspektorze', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: 'Wnętrze' }).click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const svg = editor.locator('svg');
  const full = await svg.getAttribute('viewBox');
  await page.getByRole('contentinfo').getByRole('button').click();
  const diagnostics = page.getByRole('region', { name: 'Diagnostyka' });
  const row = diagnostics.getByRole('listitem').filter({ hasText: 'może się uginać' }).first();
  await row.hover();
  await expect(editor.locator('.interior-divider[data-highlighted="true"]')).toHaveCount(1);
  await row.getByRole('button', { name: 'Pokaż' }).click();
  await expect(svg).not.toHaveAttribute('viewBox', full ?? '');
  await expect(page.getByRole('region', { name: 'Zaznaczony element' }).getByText('Wymiary gotowe')).toBeVisible();
  await editor.getByRole('button', { name: 'Całe wnętrze' }).click();
  await expect(svg).toHaveAttribute('viewBox', full ?? '');
});

test('podświetla cel diagnostyki w rzucie i na aktualnie wybranej formatce', async ({ page }) => {
  await page.goto('/');
  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  await modes.getByRole('button', { name: 'Przód', exact: true }).click();
  await page.getByRole('contentinfo').getByRole('button').click();
  const diagnostics = page.getByRole('region', { name: 'Diagnostyka' });
  const row = diagnostics.getByRole('listitem').filter({ hasText: 'może się uginać' }).first();
  const front = page.getByRole('img', { name: 'Rzut z przodu z drzwiami' });
  const outline = front.locator('[data-layer="DIAGNOSTICS"] rect');
  await row.hover();
  await expect(outline).toHaveCount(1);
  await expect(outline).toHaveAttribute('width', '773');
  await front.hover();
  await expect(outline).toHaveCount(0);

  await modes.getByRole('button', { name: 'Formatka', exact: true }).click();
  const picker = page.getByRole('combobox', { name: 'Wybrana formatka' });
  const shelf = await picker.locator('option[value$="/div:n9"]').getAttribute('value');
  if (!shelf) throw new Error('Brak półki w R1a');
  await picker.selectOption(shelf);
  await row.getByRole('button', { name: 'Pokaż' }).focus();
  const panel = page.getByRole('img', { name: 'Obrys formatki' }).locator('rect');
  await expect(panel).toHaveAttribute('data-highlighted', 'true');
  await expect(panel).toHaveCSS('stroke', 'rgb(154, 85, 34)');
  await expect(picker).toHaveValue(shelf);
});

test('pomija akcję Pokaż dla diagnostyki bez geometrii', async ({ page }) => {
  await page.goto('/');
  const height = page.getByRole('spinbutton', { name: 'Wysokość', exact: true });
  await height.fill('160');
  await height.press('Enter');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Podsumowanie' }).click();
  const diagnostics = page.getByRole('region', { name: 'Diagnostyka' });
  const row = diagnostics.getByRole('listitem').filter({ hasText: 'Nie da się wyliczyć skrzydeł' });
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: 'Pokaż' })).toHaveCount(0);
});

test('zapamiętuje akceptację ostrzeżenia i wykonuje naprawę jako jedną zmianę', async ({ page }) => {
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const ceiling = page.getByRole('spinbutton', { name: 'Wysokość sufitu (opcjonalna)' });
  const banner = page.getByRole('banner');
  const summary = steps.getByRole('button', { name: 'Podsumowanie' });
  const dimensions = steps.getByRole('button', { name: 'Wymiary i korpus' });
  const diagnostics = page.getByRole('region', { name: 'Diagnostyka' });
  const row = diagnostics.getByRole('listitem').filter({ hasText: 'Do postawienia zmontowanej szafy' });
  await ceiling.fill('2400');
  await ceiling.press('Enter');
  await summary.click();
  await row.getByRole('button', { name: 'Ignoruj' }).click();
  await expect(diagnostics.getByText('Ignorowane (1)')).toBeVisible();
  await expect(banner.getByRole('status')).toHaveText('Zapisano na tym urządzeniu');

  await page.reload();
  await summary.click();
  await diagnostics.getByText('Ignorowane (1)').click();
  await row.getByRole('button', { name: 'Przywróć' }).click();
  await row.getByRole('button', { name: 'Napraw' }).click();
  await expect(row).toHaveCount(0);
  await dimensions.click();
  const height = page.getByRole('spinbutton', { name: 'Wysokość', exact: true });
  await expect(height).toHaveValue(String(Math.floor(Math.sqrt(2375 ** 2 - 650 ** 2))));
  await banner.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(height).toHaveValue('2300');
  await summary.click();
  await expect(row).toBeVisible();
});
