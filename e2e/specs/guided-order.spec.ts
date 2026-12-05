import { expect, test } from '@playwright/test';

test('prowadzi od wymiarów przez wygląd do zamówienia i wraca do przyczyny blokady', async ({ page }) => {
  await page.goto('/');
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const preview = page.getByRole('region', { name: 'Podgląd 3D' });
  await expect(inspector.getByLabel('Złącza korpusu')).toBeHidden();
  await expect(preview).toBeVisible();
  await inspector.getByRole('button', { name: 'Urządź wnętrze' }).click();
  await expect(page.getByRole('region', { name: 'Edytor wnętrza' })).toBeVisible();
  await inspector.getByRole('button', { name: 'Wybierz wygląd' }).click();
  await expect(inspector.getByRole('searchbox', { name: 'Szukaj dekoru' })).toBeVisible();
  await expect(preview).toBeVisible();
  await inspector.getByRole('button', { name: 'Sprawdź projekt' }).click();
  await inspector.getByRole('button', { name: 'Przejdź do zamówienia' }).click();
  await expect(inspector.getByRole('heading', { name: 'Zamówienie i montaż' })).toBeVisible();
  await expect(inspector.getByLabel('Krótszy bok')).toBeHidden();

  await inspector.getByText('Ustawienia hurtowni', { exact: true }).click();
  await inspector.getByLabel('Krótszy bok').fill('110');
  await inspector.getByRole('button', { name: 'Zapisz profil' }).click();
  await inspector.getByRole('button', { name: 'Zobacz, co poprawić' }).click();
  await expect(steps.getByRole('button', { name: 'Podsumowanie' })).toHaveAttribute('aria-current', 'step');
  await expect(inspector.getByRole('button', { name: 'Przejdź do zamówienia' })).toHaveCount(0);
});

test('na telefonie dociera do ustawień z listy kroków i wraca do tego samego podglądu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const viewport = page.getByRole('main');
  await expect(steps.getByRole('button')).toHaveCount(7);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await steps.getByRole('button', { name: 'Materiały', exact: true }).click();
  await expect(inspector).toBeFocused();
  await expect(inspector.getByRole('searchbox', { name: 'Szukaj dekoru' })).toBeVisible();
  await inspector.getByRole('button', { name: 'Podgląd', exact: true }).click();
  await expect(viewport).toBeFocused();
  await expect(viewport.getByRole('region', { name: 'Podgląd 3D' })).toBeVisible();
  await expect(steps.getByRole('button', { name: 'Materiały', exact: true })).toHaveAttribute('aria-current', 'step');

  await viewport.getByRole('button', { name: 'Ustawienia', exact: true }).click();
  await expect(inspector).toBeFocused();
  await expect(inspector.getByRole('searchbox', { name: 'Szukaj dekoru' })).toBeInViewport();
});
