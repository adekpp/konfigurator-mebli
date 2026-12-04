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
