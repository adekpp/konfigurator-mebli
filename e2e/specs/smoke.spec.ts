import { expect, test } from '@playwright/test';

/**
 * Smoke E2E (issue #12): zbudowana aplikacja się ładuje, a powłoka reaguje na podstawowe interakcje.
 * Teksty sprawdzamy dosłownie, bo to je widzi użytkownik (źródło: src/i18n/pl.ts).
 */
test.describe('powłoka aplikacji', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('ładuje się z polskim tytułem', async ({ page }, testInfo) => {
    await expect(page).toHaveTitle('Konfigurator mebli');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    await expect(page.getByRole('banner').getByText('Konfigurator mebli', { exact: true })).toBeVisible();

    // Zrzut tylko do podglądu w raporcie Playwright — bez porównania ze wzorcem (wzorce wyłącznie z obrazu Docker).
    const screenshot = await page.screenshot({ path: testInfo.outputPath('powloka.png'), fullPage: true });
    await testInfo.attach('powłoka aplikacji', { body: screenshot, contentType: 'image/png' });
  });

  test('nawigacja kroków ma 7 pozycji i zaznacza wybrany krok', async ({ page }) => {
    const steps = page.getByRole('navigation', { name: 'Kroki' });
    await expect(steps.getByRole('listitem')).toHaveCount(7);
    await expect(steps.getByRole('button', { name: 'Wymiary i korpus' })).toHaveAttribute('aria-current', 'step');

    const interior = steps.getByRole('button', { name: 'Wnętrze' });
    await interior.click();
    await expect(interior).toHaveAttribute('aria-current', 'step');
    await expect(steps.locator('[aria-current]')).toHaveCount(1);
  });

  test('przełącznik trybu widoku zaznacza „Przód”', async ({ page }) => {
    const modes = page.getByRole('main');
    const front = modes.getByRole('button', { name: 'Przód', exact: true });
    await expect(modes.getByRole('button', { name: '3D', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(front).toHaveAttribute('aria-pressed', 'false');

    await front.click();
    await expect(front).toHaveAttribute('aria-pressed', 'true');
    await expect(modes.getByRole('button', { name: '3D', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });
});
