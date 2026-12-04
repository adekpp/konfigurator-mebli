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
