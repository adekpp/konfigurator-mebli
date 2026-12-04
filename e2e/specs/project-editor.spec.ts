import { expect, test } from '@playwright/test';

test('zmienia wymiar, cofa i ponawia zmianę oraz odtwarza autozapis', async ({ page }) => {
  await page.goto('/');
  const width = page.getByRole('spinbutton', { name: 'Szerokość' });
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const undo = page.getByRole('button', { name: 'Cofnij', exact: true });
  const redo = page.getByRole('button', { name: 'Ponów', exact: true });
  await expect(width).toHaveValue('1600');
  await expect(undo).toBeDisabled();

  await width.fill('1680');
  await width.press('Tab');
  await expect(undo).toBeEnabled();

  await undo.click();
  await expect(width).toHaveValue('1600');
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(width).toHaveValue('1680');

  await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await page.getByLabel('Domykacze').check();
  await expect(page.getByRole('banner').getByRole('status')).toHaveText('Zapisano na tym urządzeniu');

  await page.reload();
  await expect(width).toHaveValue('1680');
  await expect(undo).toBeDisabled();
  await steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await expect(page.getByLabel('Domykacze')).toBeChecked();
});

test('otwiera wzorzec R1b i pozwala poprawić błędny wymiar', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r1b');
  const width = page.getByRole('spinbutton', { name: 'Szerokość' });
  await expect(width).toHaveValue('2400');

  await width.fill('99');
  await width.press('Tab');
  await expect(width).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toContainText('Wpisz wartość od 100');

  await width.fill('2410');
  await width.press('Enter');
  await expect(width).toHaveValue('2410');
  await expect(width).not.toHaveAttribute('aria-invalid');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(width).toHaveValue('2400');
});
