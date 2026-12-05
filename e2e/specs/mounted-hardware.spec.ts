import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('zmienia zawias na Sensys, włącza okucia na otwartym skrzydle i sprawdza zamówienie', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r3');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const openCell = async () => {
    await steps.getByRole('button', { name: 'Wnętrze', exact: true }).click();
    await page
      .getByRole('region', { name: 'Edytor wnętrza' })
      .getByRole('button', { name: /^Komora / })
      .first()
      .press('Enter');
  };
  await openCell();
  const system = page.getByRole('combobox', { name: 'System zawiasów' });
  await system.selectOption('hettich-sensys-110');
  const grip = page.getByRole('combobox', { name: 'Uchwyt frontu' });
  await grip.selectOption('gtv-ray-192');
  await expect(page.getByText(/^SZ1-DU1 ·/)).toContainText('9071205');
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();
  await page.reload();
  await openCell();
  await expect(system).toHaveValue('hettich-sensys-110');
  await expect(grip).toHaveValue('gtv-ray-192');

  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: '3D', exact: true }).click();
  const toggle = page.getByRole('button', { name: 'Pokaż okucia', exact: true });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('combobox', { name: 'Element modelu' }).selectOption({ label: 'SZ1-DU1' });
  await page.getByRole('button', { name: 'Otwórz / zamknij skrzydło' }).press('Enter');
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('canvas')).toBeVisible();

  await steps.getByRole('button', { name: 'Okucia', exact: true }).click();
  const fittings = page.getByRole('region', { name: 'Lista okuć' });
  const showModel = fittings.getByRole('button', { name: /Obejrzyj w 3D.*Hettich Sensys.*nakładany/ });
  await showModel.click();
  const dialog = page.getByRole('dialog', { name: /Hettich Sensys.*nakładany/ });
  await expect(dialog).toContainText('9071205');
  await expect(dialog.locator('canvas')).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Dokumentacja okucia' })).toHaveAttribute(
    'href',
    /hettich\.com.*9071205/,
  );
  await page.keyboard.press('Escape');
  await expect(showModel).toBeFocused();

  const download = page.waitForEvent('download');
  await fittings.getByRole('button', { name: 'Okucia CSV' }).click();
  const order = await readFile(await (await download).path(), 'utf8');
  for (const code of ['9071205', '9071575', 'UZ-RAY-192-20M']) expect(order).toContain(code);
});
