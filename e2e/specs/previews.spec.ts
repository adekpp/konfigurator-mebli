import { expect, test } from '@playwright/test';

test('pokazuje rzut SVG z wymiarami, drzwiami i wnętrzem', async ({ page }) => {
  await page.goto('/');
  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  await modes.getByRole('button', { name: 'Przód', exact: true }).click();
  const front = page.getByRole('img', { name: 'Rzut z przodu z drzwiami' });
  await expect(front).toBeVisible();
  await expect(front.locator('[data-layer="DIMENSIONS"]')).toContainText('1600');
  await expect(front.locator('[data-layer="DOORS_FRONT"]')).toBeVisible();

  const toggle = page.getByRole('button', { name: 'Pokaż drzwi' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  const interior = page.getByRole('img', { name: 'Rzut z przodu bez drzwi' });
  await expect(interior.locator('[data-layer="DOORS_FRONT"]')).toHaveCount(0);
  await expect(interior.locator('[data-layer="INTERIOR"]')).toBeVisible();

  await modes.getByRole('button', { name: 'Wnętrze', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Edytor wnętrza' })).toBeVisible();
  await expect(toggle).toHaveCount(0);
  await modes.getByRole('button', { name: 'Formatka', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Obrys formatki' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Wybrana formatka' })).toBeVisible();
});

test('rysuje model WebGL i przesuwa wybrane skrzydło klawiaturą', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  await modes.getByRole('button', { name: 'Drzwi', exact: true }).click();
  const view = page.getByRole('region', { name: 'Podgląd 3D' });
  const canvas = view.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(view.getByRole('button', { name: 'Kamera z przodu' })).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() =>
      canvas.evaluate((surface) => surface instanceof HTMLCanvasElement && surface.getContext('webgl2') !== null),
    )
    .toBe(true);

  const parts = view.getByRole('combobox', { name: 'Element modelu' });
  const leaf = await parts.locator('option[value$="/SK1-WP"]').getAttribute('value');
  if (!leaf) throw new Error('Brak skrzydła w podglądzie R1a');
  await parts.selectOption(leaf);
  const slide = view.getByRole('button', { name: 'Przesuń skrzydło' });
  await slide.focus();
  // Poczekaj na klatkę 3D z zaznaczeniem po aktualizacji z formularza.
  await canvas.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  const before = await canvas.screenshot();
  await slide.press('Enter');
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await slide.press('Enter');
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(true);

  await modes.getByRole('button', { name: 'Formatka', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Wybrana formatka' })).toHaveValue(leaf);
});

test('mieści przełączniki i rysunek w wąskim oknie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto('/');
  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  await modes.getByRole('button', { name: 'Przód', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Rzut z przodu z drzwiami' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
